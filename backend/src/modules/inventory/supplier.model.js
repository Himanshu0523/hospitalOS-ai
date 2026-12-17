// src/modules/inventory/supplier.model.js
const mongoose = require('mongoose');

const supplierSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        name: { type: String, required: true },
        contactPerson: String,
        phone: String,
        email: String,
        address: String,
        gstin: String,
        status: { type: String, enum: ['active','inactive'], default: 'active' },
    },
    { timestamps: true }
);

supplierSchema.index({ hospitalId: 1, name: 1 });

module.exports = mongoose.model('Supplier', supplierSchema);