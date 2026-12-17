const express = require('express');
const crypto = require('crypto');
const PaymentGatewayOrder = require('./paymentGateway.model');
const auditService = require('../audit/audit.service');
const logger = require('../../config/logger');

const router = express.Router();

function safeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') return false;
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

function verifyWebhookSignature(rawBody, signature, secret) {
    const expected = crypto
        .createHmac('sha256', secret)
        .update(rawBody)
        .digest('hex');
    return safeEqual(expected, signature);
}

router.post('/', async (req, res) => {
    const signature = req.headers['x-razorpay-signature'];
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!secret) {
        logger.error('RAZORPAY_WEBHOOK_SECRET not configured');
        return res.status(500).json({ success: false, error: 'Webhook secret missing' });
    }

    if (!Buffer.isBuffer(req.body)) {
        logger.error('Razorpay webhook received non-raw body — mount express.raw() before express.json()');
        return res.status(400).json({ success: false, error: 'Raw body required' });
    }

    const rawBody = req.body.toString('utf8');

    if (!signature || !verifyWebhookSignature(rawBody, signature, secret)) {
        logger.warn({ signature }, 'Razorpay webhook signature mismatch');
        return res.status(400).json({ success: false, error: 'Invalid signature' });
    }

    let event;
    try {
        event = JSON.parse(rawBody);
    } catch {
        return res.status(400).json({ success: false, error: 'Invalid JSON' });
    }

    const eventType = event.event;
    const payload = event.payload?.payment?.entity || event.payload?.refund?.entity || {};

    logger.info({ eventType, orderId: payload.order_id, paymentId: payload.id }, 'razorpay webhook');

    try {
        if (eventType === 'payment.captured') {
            const orderId = payload.order_id;
            const paymentId = payload.id;
            if (orderId && paymentId) {
                const record = await PaymentGatewayOrder.findOne({ orderId });
                if (record && record.status !== 'paid') {
                    record.status = 'paid';
                    record.paymentId = paymentId;
                    record.verifiedAt = new Date();
                    record.rawResponse = event;
                    await record.save();

                    // Credit invoice
                    const amountRupees = record.amount / 100;
                    const invoiceService = require('./invoice.service');
                    await invoiceService.addPayment(record.hospitalId, record.invoiceId, {
                        amount: amountRupees,
                        method: 'razorpay',
                        reference: paymentId,
                    }, null).catch((e) => logger.error({ err: e.message }, 'webhook invoice credit failed'));
                }
            }
        }

        if (eventType === 'payment.failed') {
            const orderId = payload.order_id;
            if (orderId) {
                await PaymentGatewayOrder.updateOne(
                    { orderId, status: { $in: ['created', 'attempted'] } },
                    { status: 'failed', failureReason: payload.error_description || 'Payment failed', rawResponse: event }
                );
            }
        }

        if (eventType === 'refund.processed' || eventType === 'refund.failed') {
            const paymentId = payload.payment_id;
            if (paymentId) {
                await PaymentGatewayOrder.updateOne(
                    { paymentId },
                    {
                        $set: {
                            rawResponse: event,
                            status: eventType === 'refund.processed' ? 'refunded' : 'paid',
                        },
                    }
                ).catch((e) => logger.error({ err: e.message }, 'webhook refund update failed'));
            }
        }

        auditService.record({
            hospitalId: null,
            actorId: null,
            action: `webhook.razorpay.${eventType}`,
            resourceType: 'PaymentGatewayOrder',
            resourceId: null,
            status: 'success',
            ip: req.ip,
            requestId: req.id,
            metadata: { eventType, orderId: payload.order_id, paymentId: payload.id },
        }).catch(() => {});

        res.json({ success: true });
    } catch (e) {
        logger.error({ err: e.message }, 'webhook processing error');
        res.status(500).json({ success: false, error: 'Webhook processing failed' });
    }
});

module.exports = router;