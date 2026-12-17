
const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        resourceType: {
            type: String,
            enum: ['patient','prescription','invoice','lab_report','radiology_report','discharge_summary','insurance_claim','other'],
            required: true,
            index: true,
        },
        resourceId: { type: mongoose.Schema.Types.ObjectId, index: true },
        category: {
            type: String,
            enum: ['id_proof','prescription','lab_report','discharge','invoice','claim','image','consent','other'],
            default: 'other',
        },
        originalName: { type: String, required: true },
        mimeType: { type: String, required: true },
        sizeBytes: { type: Number, required: true },
        storageKey: { type: String, required: true },
        sha256: { type: String, index: true },
        version: { type: Number, default: 1 },
        isLatest: { type: Boolean, default: true, index: true },
        replacesId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', default: null }, // version chain
        uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        notes: String,
        tags: [String],
        isDeleted: { type: Boolean, default: false },
    },
    { timestamps: true }
);

documentSchema.index({ hospitalId: 1, resourceType: 1, resourceId: 1, isLatest: 1 });

module.exports = mongoose.model('Document', documentSchema);