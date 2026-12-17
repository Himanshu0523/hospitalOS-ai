// src/modules/inventory/item.model.js
const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        code: { type: String, required: true },
        name: { type: String, required: true },
        category: { type: String, enum: ['consumable','equipment','linen','stationery','other'], default: 'consumable' },
        unit: { type: String, default: 'pcs' },
        stock: { type: Number, default: 0, min: 0 },
        reorderLevel: { type: Number, default: 10 },
        unitCost: { type: Number, default: 0, min: 0 },
        supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' },
        status: { type: String, enum: ['active','inactive'], default: 'active' },
    },
    { timestamps: true }
);

itemSchema.index({ hospitalId: 1, code: 1 }, { unique: true });

module.exports = mongoose.model('InventoryItem', itemSchema);