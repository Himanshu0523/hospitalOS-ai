// Tracks gateway orders separately from Invoice so we can reconcile even if
// the invoice record is later amended.
const mongoose = require('mongoose');

const paymentGatewayOrderSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
        provider: { type: String, enum: ['razorpay'], default: 'razorpay' },
        orderId: { type: String, required: true, unique: true },       // razorpay order_id
        amount: { type: Number, required: true },                      // in paise (smallest unit)
        currency: { type: String, default: 'INR' },
        receipt: { type: String },                                     // your internal ref
        status: {
            type: String,
            enum: ['created','attempted','paid','failed','refunded','partially_refunded'],
            default: 'created',
            index: true,
        },
        paymentId: { type: String },                                   // razorpay_payment_id
        signature: { type: String },
        verifiedAt: Date,
        failureReason: String,
        idempotencyKey: { type: String, index: true },                 // to dedupe
        rawResponse: Object,                                           // webhook payload
    },
    { timestamps: true }
);

paymentGatewayOrderSchema.index({ hospitalId: 1, invoiceId: 1 });

module.exports = mongoose.model('PaymentGatewayOrder', paymentGatewayOrderSchema);