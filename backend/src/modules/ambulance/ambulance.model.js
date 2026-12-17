const mongoose = require('mongoose');

const ambulanceSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        registrationNumber: { type: String, required: true },
        type: { type: String, enum: ['basic','advanced_life_support','patient_transport','neonatal'], default: 'basic' },
        driverName: String,
        driverPhone: String,
        capacity: { type: Number, default: 2 },
        status: { type: String, enum: ['available','on_trip','maintenance','out_of_service'], default: 'available', index: true },
        lastServiceAt: Date,
        notes: String,
    },
    { timestamps: true }
);
ambulanceSchema.index({ hospitalId: 1, registrationNumber: 1 }, { unique: true });

module.exports = mongoose.model('Ambulance', ambulanceSchema);