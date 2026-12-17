
const crypto = require('crypto');
const mongoose = require('mongoose');
const encryptedFieldPlugin = require('../../shared/models/encryptedField.plugin');
const { decrypt } = require('../../shared/utils/crypto');

function hashPhone(plainOrEncryptedPhone) {
    const plain = String(decrypt(plainOrEncryptedPhone)).trim();
    const key = Buffer.from(process.env.PHI_ENCRYPTION_KEY, 'hex');
    return crypto.createHmac('sha256', key).update(plain).digest('hex');
}

const patientSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        mrn: { type: String, required: true }, // medical record number
        firstName: { type: String, required: true, trim: true },
        lastName: { type: String, required: true, trim: true },
        gender: { type: String, enum: ['male', 'female', 'other'], required: true },
        dateOfBirth: { type: Date, required: true },
        phone: { type: String, trim: true },
        phoneHash: { type: String, index: true }, // HMAC-SHA256 blind index for exact-match lookup
        email: { type: String, lowercase: true, trim: true },
        address: {
            line1: String, line2: String, city: String, state: String, pincode: String,
        },
        emergencyContact: {
            name: String, phone: String, relationship: String,
        },
        bloodGroup: { type: String, enum: ['A+','A-','B+','B-','AB+','AB-','O+','O-','unknown'], default: 'unknown' },
        allergies: [String],
        alerts: [String],
        status: { type: String, enum: ['active', 'inactive', 'deceased'], default: 'active' },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

patientSchema.index({ hospitalId: 1, mrn: 1 }, { unique: true });
patientSchema.index({ hospitalId: 1, phone: 1 });
patientSchema.index({ hospitalId: 1, phoneHash: 1 });
patientSchema.index({ hospitalId: 1, lastName: 1, firstName: 1 });

// Full-name virtual
patientSchema.virtual('fullName').get(function () {
    return `${this.firstName} ${this.lastName}`;
});

// Field-level PHI encryption (AES-256-GCM)
patientSchema.plugin(encryptedFieldPlugin, {
    fields: [
        'phone', 'email',
        'address.line1', 'address.line2',
        'emergencyContact.name', 'emergencyContact.phone',
    ],
});

// Maintain HMAC blind index on plaintext phone whenever phone is created or saved
patientSchema.pre('save', function (next) {
    if (this.isModified('phone')) {
        this.phoneHash = this.phone ? hashPhone(this.phone) : undefined;
    }
    next();
});

// Keep phoneHash synced when service.update() calls findOneAndUpdate
patientSchema.pre('findOneAndUpdate', function (next) {
    const update = this.getUpdate() || {};
    const nextPhone = update.phone !== undefined ? update.phone : update.$set?.phone;
    if (nextPhone !== undefined) {
        const nextHash = nextPhone ? hashPhone(nextPhone) : null;
        if (update.$set) update.$set.phoneHash = nextHash;
        else update.phoneHash = nextHash;
    }
    next();
});

// Ensure getters run on toJSON / toObject
patientSchema.set('toJSON', { getters: true, virtuals: true });
patientSchema.set('toObject', { getters: true, virtuals: true });

patientSchema.statics.hashPhone = hashPhone;

module.exports = mongoose.model('Patient', patientSchema);