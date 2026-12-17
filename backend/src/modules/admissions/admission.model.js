
const mongoose = require('mongoose');

const admissionSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        admissionNumber: { type: String, required: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        wardId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ward', required: true },
        bedId: { type: mongoose.Schema.Types.ObjectId, ref: 'Bed', required: true, index: true },
        admittedAt: { type: Date, default: Date.now, required: true },
        admittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        reason: String,
        diagnosis: String,
        status: { type: String, enum: ['active', 'discharged', 'transferred'], default: 'active', index: true },
        dischargedAt: Date,
        dischargedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        dischargeSummary: String,
        dischargeType: { type: String, enum: ['recovered', 'referred', 'lama', 'expired', 'transferred'], },
        transferredTo: String,
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

admissionSchema.index({ hospitalId: 1, admissionNumber: 1 }, { unique: true });
admissionSchema.index({ hospitalId: 1, patientId: 1, status: 1 });

module.exports = mongoose.model('Admission', admissionSchema);