const mongoose = require('mongoose');

const labTestSchema = new mongoose.Schema({
    code: { type: String, required: true },        // e.g. "CBC"
    name: { type: String, required: true },
    sampleType: { type: String, default: 'blood' },
}, { _id: false });

const labOrderSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
        tests: { type: [labTestSchema], validate: v => v.length > 0 },
        status: {
            type: String,
            enum: ['ordered', 'sample_collected', 'processing', 'result_ready', 'verified', 'cancelled'],
            default: 'ordered',
            index: true,
        },
        priority: { type: String, enum: ['routine', 'urgent', 'stat'], default: 'routine' },
        sampleCollectedAt: Date,
        sampleCollectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        resultEnteredAt: Date,
        resultEnteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        verifiedAt: Date,
        verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        results: [{
            code: String,
            value: String,
            unit: String,
            referenceRange: String,
            flag: { type: String, enum: ['normal', 'high', 'low', 'critical'], default: 'normal' },
        }],
        notes: String,
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

labOrderSchema.index({ hospitalId: 1, patientId: 1, createdAt: -1 });
labOrderSchema.index({ hospitalId: 1, status: 1 });

module.exports = mongoose.model('LabOrder', labOrderSchema);