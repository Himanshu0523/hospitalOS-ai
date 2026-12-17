const PaymentGatewayOrder = require('./paymentGateway.model');
const Invoice = require('./invoice.model');
const ReconciliationRun = require('./reconciliation.model');

async function run(hospitalId, { from, to } = {}) {
    const fromDate = from ? new Date(from) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const toDate = to ? new Date(to) : new Date();

    const runDoc = await ReconciliationRun.create({
        hospitalId, periodFrom: fromDate, periodTo: toDate, status: 'running',
    });

    try {
        // 1. All gateway orders in period that are paid
        const gatewayPaid = await PaymentGatewayOrder.find({
            hospitalId, status: 'paid',
            createdAt: { $gte: fromDate, $lte: toDate },
        }).lean();

        // 2. All invoice payments in period with method='razorpay'
        const invoices = await Invoice.find({
            hospitalId,
            createdAt: { $gte: fromDate, $lte: toDate },
            'payments.method': 'razorpay',
        }).lean();

        // 3. Build lookup by paymentId
        const gatewayByPayment = new Map();
        for (const g of gatewayPaid) {
            if (g.paymentId) gatewayByPayment.set(g.paymentId, g);
        }

        const internalByPayment = new Map();
        for (const inv of invoices) {
            for (const p of inv.payments || []) {
                if (p.method === 'razorpay' && p.reference) {
                    internalByPayment.set(p.reference, { invoice: inv, payment: p });
                }
            }
        }

        const discrepancies = [];
        let matched = 0, amountMismatch = 0, missingInGateway = 0, missingInInternal = 0, orphanGateway = 0;

        // 4. Walk gateway payments, find matching internal
        for (const [pid, g] of gatewayByPayment) {
            const internal = internalByPayment.get(pid);
            if (!internal) {
                missingInInternal++;
                discrepancies.push({
                    type: 'missing_internal', gatewayOrderId: g.orderId, gatewayPaymentId: pid,
                    internalAmount: 0, gatewayAmount: g.amount / 100,
                    note: 'Gateway paid but no matching invoice payment found',
                });
                continue;
            }
            const gatewayRupees = g.amount / 100;
            const internalRupees = internal.payment.amount;
            if (Math.abs(gatewayRupees - internalRupees) > 0.01) {
                amountMismatch++;
                discrepancies.push({
                    type: 'amount_mismatch', gatewayOrderId: g.orderId, gatewayPaymentId: pid,
                    invoiceId: internal.invoice._id,
                    internalAmount: internalRupees, gatewayAmount: gatewayRupees,
                });
            } else {
                matched++;
            }
        }

        // 5. Walk internal payments, find missing gateway
        for (const [pid, internal] of internalByPayment) {
            if (!gatewayByPayment.has(pid)) {
                missingInGateway++;
                discrepancies.push({
                    type: 'missing_in_gateway', gatewayPaymentId: pid,
                    invoiceId: internal.invoice._id,
                    internalAmount: internal.payment.amount, gatewayAmount: 0,
                    note: 'Invoice payment recorded but no gateway order matches',
                });
            }
        }

        // 6. Gateway orders with no paymentId (created but never paid)
        const createdOnly = await PaymentGatewayOrder.countDocuments({
            hospitalId, status: 'created',
            createdAt: { $gte: fromDate, $lte: toDate },
        });

        runDoc.status = 'completed';
        runDoc.summary = {
            gatewayOrders: gatewayPaid.length + createdOnly,
            gatewayPaid: gatewayPaid.length,
            invoicePayments: internalByPayment.size,
            matched, amountMismatch,
            missingInGateway, missingInInternal,
            duplicateGateway: 0, orphanGateway,
        };
        runDoc.discrepancies = discrepancies;
        runDoc.completedAt = new Date();
        await runDoc.save();

        return runDoc;
    } catch (e) {
        runDoc.status = 'failed';
        await runDoc.save();
        throw e;
    }
}

async function listRuns(hospitalId, { page = 1, limit = 20 } = {}) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
        ReconciliationRun.find({ hospitalId }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        ReconciliationRun.countDocuments({ hospitalId }),
    ]);
    return { items, total, page, limit };
}

module.exports = { run, listRuns };