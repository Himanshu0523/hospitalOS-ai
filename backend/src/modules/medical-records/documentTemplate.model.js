const mongoose = require('mongoose');

const documentTemplateSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        type: { type: String, required: true },   // e.g. 'discharge_summary', 'consultation_note', 'op_note'
        name: { type: String, required: true },
        body: { type: String, required: true },   // supports simple {{placeholders}}
        placeholders: [String],
        isDefault: { type: Boolean, default: false },
        active: { type: Boolean, default: true },
    },
    { timestamps: true }
);
documentTemplateSchema.index({ hospitalId: 1, type: 1 });

module.exports = mongoose.model('DocumentTemplate', documentTemplateSchema);