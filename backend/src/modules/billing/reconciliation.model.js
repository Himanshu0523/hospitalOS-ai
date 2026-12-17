
const mongoose = require('mongoose');

const reconciliationRunSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        periodFrom: Date,
        periodTo: Date,
        status: { type: String, enum: ['running','completed','failed'], default: 'running' },
        summary: {
            gatewayOrders: Number,
            gatewayPaid: Number,
            invoicePayments: Number,
            matched: Number,
            amountMismatch: Number,
            missingInGateway: Number,
            missingInInternal: Number,
            duplicateGateway: Number,
            orphanGateway: Number,
        },
        discrepancies: [{
            type: { type: String },        // 'amount_mismatch', 'missing_internal', 'orphan'
            gatewayOrderId: String,
            gatewayPaymentId: String,
            invoiceId: mongoose.Schema.Types.ObjectId,
            internalAmount: Number,
            gatewayAmount: Number,
            note: String,
        }],
        completedAt: Date,
    },
    { timestamps: true }
);

module.exports = mongoose.model('ReconciliationRun', reconciliationRunSchema);