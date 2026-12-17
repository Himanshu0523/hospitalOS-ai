const mongoose = require('mongoose');

const hospitalSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        code: { type: String, required: true, unique: true, uppercase: true, trim: true },
        type: { type: String, enum: ['multi_speciality', 'single_speciality', 'clinic'], default: 'multi_speciality' },
        registrationNumber: { type: String, trim: true },
        address: {
            line1: String,
            line2: String,
            city: String,
            state: String,
            pincode: String,
            country: { type: String, default: 'India' },
        },
        contact: { phone: String, email: String, website: String },
        bedCapacity: { type: Number, default: 0 },
        status: { type: String, enum: ['active', 'inactive', 'suspended'], default: 'active' },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);


hospitalSchema.index({ status: 1 });

module.exports = mongoose.model('Hospital', hospitalSchema);
