// src/modules/inventory/movement.model.js
const mongoose = require('mongoose');

const movementSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryItem', required: true, index: true },
        type: { type: String, enum: ['in','out','adjustment'], required: true },
        quantity: { type: Number, required: true }, // positive number; type determines direction
        reason: String,
        reference: String, // PO number, ward code, etc.
        performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

movementSchema.index({ hospitalId: 1, itemId: 1, createdAt: -1 });

module.exports = mongoose.model('StockMovement', movementSchema);