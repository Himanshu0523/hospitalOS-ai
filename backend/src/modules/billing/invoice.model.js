
const mongoose = require('mongoose');

const invoiceItemSchema = new mongoose.Schema({
    description: { type: String, required: true },
    category: { type: String, enum: ['consultation', 'procedure', 'lab', 'radiology', 'pharmacy', 'admission', 'other'], default: 'other' },
    quantity: { type: Number, default: 1, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true, min: 0 }, // quantity * unitPrice
}, { _id: false });

const paymentSchema = new mongoose.Schema({
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, enum: ['cash', 'card', 'upi', 'netbanking', 'insurance', 'other'], required: true },
    reference: String,
    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    receivedAt: { type: Date, default: Date.now },
}, { _id: true });

const invoiceSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        invoiceNumber: { type: String, required: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
        admissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission' },
        items: { type: [invoiceItemSchema], validate: v => v.length > 0 },
        subtotal: { type: Number, required: true, min: 0 },
        discount: { type: Number, default: 0, min: 0 },
        tax: { type: Number, default: 0, min: 0 },
        total: { type: Number, required: true, min: 0 },
        amountPaid: { type: Number, default: 0, min: 0 },
        balance: { type: Number, required: true, min: 0 },
        payments: { type: [paymentSchema], default: [] },
        status: { type: String, enum: ['draft', 'issued', 'partially_paid', 'paid', 'refunded', 'void'], default: 'issued', index: true },
        refunds: [{
            amount: Number,
            reason: String,
            refundedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
            refundedAt: { type: Date, default: Date.now },
        }],
        notes: String,
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

invoiceSchema.index({ hospitalId: 1, invoiceNumber: 1 }, { unique: true });
invoiceSchema.index({ hospitalId: 1, patientId: 1, createdAt: -1 });
invoiceSchema.index({ hospitalId: 1, status: 1 });

module.exports = mongoose.model('Invoice', invoiceSchema);