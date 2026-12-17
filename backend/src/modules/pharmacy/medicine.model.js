
const mongoose = require('mongoose');

const medicineBatchSchema = new mongoose.Schema({
    batchNumber: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0 },
    expiryDate: { type: Date, required: true },
    costPerUnit: { type: Number, default: 0 },
}, { _id: true });

const medicineSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        code: { type: String, required: true, trim: true },
        name: { type: String, required: true, trim: true },
        genericName: String,
        form: { type: String, enum: ['tablet', 'capsule', 'syrup', 'injection', 'ointment', 'drops', 'other'], default: 'tablet' },
        strength: String,           // e.g. "500mg"
        unitPrice: { type: Number, required: true, min: 0 },
        stock: { type: Number, default: 0, min: 0 },
        reorderLevel: { type: Number, default: 10 },
        batches: [medicineBatchSchema],
        status: { type: String, enum: ['active', 'inactive'], default: 'active' },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

medicineSchema.index({ hospitalId: 1, code: 1 }, { unique: true });
medicineSchema.index({ hospitalId: 1, name: 1 });
medicineSchema.index({ hospitalId: 1, stock: 1 });

module.exports = mongoose.model('Medicine', medicineSchema);