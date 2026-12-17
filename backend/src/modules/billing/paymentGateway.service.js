const crypto = require('crypto');
const { getRazorpay } = require('../../config/razorpay');

const PaymentGatewayOrder = require('./paymentGateway.model');
const Invoice = require('./invoice.model');
const invoiceService = require('./invoice.service');

const { NotFoundError, ConflictError, ValidationError } = require('../../shared/errors');

function safeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') return false;
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

// ── Create order (server-side) ──────────────────────────────
async function createOrder(hospitalId, { invoiceId, amount, currency = 'INR' }) {
    const invoice = await Invoice.findOne({ _id: invoiceId, hospitalId });
    if (!invoice) throw new NotFoundError('Invoice not found');
    if (invoice.status === 'paid' || invoice.status === 'refunded') {
        throw new ConflictError(`Invoice already ${invoice.status}`);
    }

    const amountPaise = Math.round((amount || invoice.balance) * 100);
    if (amountPaise <= 0) throw new ValidationError('Amount must be positive');

    const rzp = getRazorpay();
    const order = await rzp.orders.create({
        amount: amountPaise,
        currency,
        receipt: `INV-${invoice.invoiceNumber}-${Date.now()}`,
        notes: { invoiceId: invoice._id.toString(), hospitalId: hospitalId.toString() },
    });

    const record = await PaymentGatewayOrder.create({
        hospitalId,
        invoiceId: invoice._id,
        provider: 'razorpay',
        orderId: order.id,
        amount: amountPaise,
        currency,
        receipt: order.receipt,
        status: 'created',
    });

    return {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId: process.env.RAZORPAY_KEY_ID,   // safe to expose — frontend needs it
        gatewayRecordId: record._id.toString(),
    };
}

// ── Verify payment signature (after checkout success) ───────
// Razorpay requires: generated_signature = hmac_sha256(order_id + "|" + payment_id, key_secret)
function verifyPaymentSignature({ orderId, paymentId, signature }) {
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) throw new Error('Razorpay key secret not configured');
    if (!orderId || !paymentId || !signature) return false;

    const expected = crypto
        .createHmac('sha256', secret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

    return safeEqual(expected, signature);
}

async function verifyAndCapture(hospitalId, { orderId, paymentId, signature }) {
    if (!verifyPaymentSignature({ orderId, paymentId, signature })) {
        throw new ValidationError('Invalid payment signature');
    }

    const record = await PaymentGatewayOrder.findOne({ hospitalId, orderId });
    if (!record) throw new NotFoundError('Gateway order not found');

    // Idempotent — if already captured, return current state
    if (record.status === 'paid') {
        return { alreadyCaptured: true, record };
    }

    record.status = 'paid';
    record.paymentId = paymentId;
    record.signature = signature;
    record.verifiedAt = new Date();
    await record.save();

    // Credit the invoice using the existing payment flow
    const amountRupees = record.amount / 100;
    await invoiceService.addPayment(hospitalId, record.invoiceId, {
        amount: amountRupees,
        method: 'razorpay',
        reference: paymentId,
    }, null);  // actorId null — gateway-initiated

    return { alreadyCaptured: false, record };
}

// ── Refund via gateway ─────────────────────────────────────
async function refundViaGateway(hospitalId, { paymentId, amount, reason, speed = 'normal' }) {
    const rzp = getRazorpay();
    const amountPaise = Math.round(amount * 100);

    const refund = await rzp.payments.refund(paymentId, {
        amount: amountPaise,
        speed,
        notes: { reason: reason || 'Refund initiated from HospitalOS' },
    });

    return {
        refundId: refund.id,
        amount: refund.amount / 100,
        status: refund.status,
        speed: refund.speed,
    };
}

module.exports = { createOrder, verifyPaymentSignature, verifyAndCapture, refundViaGateway };