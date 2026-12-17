const Invoice = require('./invoice.model');
const Patient = require('../patients/patient.model');
const { NotFoundError, ConflictError, ValidationError } = require('../../shared/errors');

async function nextInvoiceNumber(hospitalId) {
    const count = await Invoice.countDocuments({ hospitalId });
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return `INV-${date}-${String(count + 1).padStart(6, '0')}`;
}

function computeTotals(items, discount, tax) {
    const subtotal = items.reduce((s, it) => s + (it.quantity * it.unitPrice), 0);
    const total = Math.max(0, subtotal - discount + tax);
    return { subtotal, total };
}

async function create(hospitalId, data, actorId) {
    const patient = await Patient.findOne({ _id: data.patientId, hospitalId });
    if (!patient) throw new NotFoundError('Patient not found');

    const items = data.items.map(it => ({ ...it, amount: it.quantity * it.unitPrice }));
    const { subtotal, total } = computeTotals(items, data.discount || 0, data.tax || 0);
    const invoiceNumber = await nextInvoiceNumber(hospitalId);

    return Invoice.create({
        hospitalId,
        invoiceNumber,
        patientId: data.patientId,
        appointmentId: data.appointmentId,
        admissionId: data.admissionId,
        items,
        subtotal,
        discount: data.discount || 0,
        tax: data.tax || 0,
        total,
        balance: total,
        status: 'issued',
        notes: data.notes,
        createdBy: actorId,
    });
}

async function findById(hospitalId, id) {
    const inv = await Invoice.findOne({ _id: id, hospitalId })
        .populate('patientId', 'firstName lastName mrn');
    if (!inv) throw new NotFoundError('Invoice not found');
    return inv;
}

async function list(hospitalId, q) {
    const filter = { hospitalId };
    if (q.patientId) filter.patientId = q.patientId;
    if (q.status) filter.status = q.status;
    const skip = (q.page - 1) * q.limit;
    const [items, total] = await Promise.all([
        Invoice.find(filter).sort({ createdAt: -1 }).skip(skip).limit(q.limit)
        .populate('patientId', 'firstName lastName mrn').lean(),
        Invoice.countDocuments(filter),
    ]);
    return { items, total, page: q.page, limit: q.limit };
}

async function addPayment(hospitalId, id, { amount, method, reference }, actorId) {
    const inv = await Invoice.findOne({ _id: id, hospitalId });
    if (!inv) throw new NotFoundError('Invoice not found');
    if (inv.status === 'void' || inv.status === 'refunded') {
        throw new ConflictError(`Cannot pay a ${inv.status} invoice`);
    }
    if (amount > inv.balance) throw new ValidationError(`Amount exceeds balance (${inv.balance})`);

    inv.payments.push({ amount, method, reference, receivedBy: actorId, receivedAt: new Date() });
    inv.amountPaid += amount;
    inv.balance = Math.max(0, inv.total - inv.amountPaid - (inv.refunds?.reduce((s, r) => s + r.amount, 0) || 0));
    inv.status = inv.balance === 0 ? 'paid' : 'partially_paid';
    inv.updatedBy = actorId;
    await inv.save();
    return inv;
}

async function refund(hospitalId, id, { amount, reason, viaGateway = false }, actorId) {
    const inv = await Invoice.findOne({ _id: id, hospitalId });
    if (!inv) throw new NotFoundError('Invoice not found');

    const alreadyRefunded = inv.refunds.reduce((s, r) => s + r.amount, 0);
    if (amount + alreadyRefunded > inv.amountPaid) {
        throw new ValidationError('Refund exceeds amount paid');
    }

    let gatewayRefund = null;
    if (viaGateway) {
        // Find the gateway payment for this invoice
        const PaymentGatewayOrder = require('./paymentGateway.model');
        const gw = await PaymentGatewayOrder.findOne({
            hospitalId, invoiceId: inv._id, status: 'paid',
        });
        if (!gw || !gw.paymentId) {
            throw new ConflictError('No gateway payment found for this invoice');
        }

        const gatewayService = require('./paymentGateway.service');
        gatewayRefund = await gatewayService.refundViaGateway(hospitalId, {
            paymentId: gw.paymentId, amount, reason,
        });
    }

    inv.refunds.push({
        amount, reason, refundedBy: actorId, refundedAt: new Date(),
        gatewayRefundId: gatewayRefund?.refundId,
        gatewayStatus: gatewayRefund?.status,
    });
    inv.balance = Math.max(0, inv.total - inv.amountPaid - (alreadyRefunded + amount));
    inv.status = inv.balance === 0 && inv.amountPaid - (alreadyRefunded + amount) <= 0 ? 'refunded' : 'partially_paid';
    inv.updatedBy = actorId;
    await inv.save();
    return inv;
}

module.exports = { create, findById, list, addPayment, refund };