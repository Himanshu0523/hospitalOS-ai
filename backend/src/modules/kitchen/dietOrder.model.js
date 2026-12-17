const mongoose = require('mongoose');

const dietOrderSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        admissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission' },
        dietType: {
            type: String,
            enum: ['regular','diabetic','low_sodium','low_fat','renal','liquid','soft','npo','enteral','parenteral'],
            default: 'regular',
        },
        allergies: [String],
        preferences: [String],
        mealSchedule: [{
            meal: { type: String, enum: ['breakfast','lunch','dinner','snack'] },
            items: [String],
            status: { type: String, enum: ['scheduled','prepared','delivered','skipped'], default: 'scheduled' },
            deliveredAt: Date,
        }],
        status: { type: String, enum: ['active','paused','stopped'], default: 'active', index: true },
        orderedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        notes: String,
    },
    { timestamps: true }
);
dietOrderSchema.index({ hospitalId: 1, patientId: 1, status: 1 });

module.exports = mongoose.model('DietOrder', dietOrderSchema);