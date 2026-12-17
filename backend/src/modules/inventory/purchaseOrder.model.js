// src/modules/inventory/purchaseOrder.model.js
const mongoose = require('mongoose');

const poItemSchema = new mongoose.Schema({
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryItem', required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitCost: { type: Number, required: true, min: 0 },
    receivedQuantity: { type: Number, default: 0, min: 0 },
}, { _id: false });

const purchaseOrderSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        poNumber: { type: String, required: true },
        supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
        items: { type: [poItemSchema], validate: v => v.length > 0 },
        totalAmount: { type: Number, required: true, min: 0 },
        status: { type: String, enum: ['draft','pending_approval','approved','ordered','partially_received','received','cancelled'], default: 'draft', index: true },
        orderedAt: Date,
        expectedDelivery: Date,
        receivedAt: Date,
        notes: String,
        requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

purchaseOrderSchema.index({ hospitalId: 1, poNumber: 1 }, { unique: true });

module.exports = mongoose.model('PurchaseOrder', purchaseOrderSchema);