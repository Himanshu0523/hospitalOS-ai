
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        name: { type: String, required: true, trim: true },
        email: { type: String, required: true, lowercase: true, trim: true },
        phone: { type: String, trim: true },
        passwordHash: { type: String, required: true, select: false },
        roles: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Role' }],
        departmentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Department' }],
        status: { type: String, enum: ['active', 'inactive', 'suspended'], default: 'active' },
        emailVerified: { type: Boolean, default: false },
        mfaEnabled: { type: Boolean, default: false },
        mfaSecret: { type: String, select: false },          // TOTP secret — hidden by default
        mfaRecoveryCodes: { type: [String], select: false }, // hashed recovery codes
        failedLoginAttempts: { type: Number, default: 0 },
        lockedUntil: { type: Date, default: null },
        lastLoginAt: Date,
        passwordChangedAt: Date,
    },
    { timestamps: true }
);

userSchema.index({ hospitalId: 1, email: 1 }, { unique: true });
userSchema.index({ status: 1 });

// NOTE: async pre-hook — do NOT call next()
userSchema.pre('save', async function () {
    if (!this.isModified('passwordHash')) return;
    // If the value already looks like a bcrypt hash, don't re-hash it.
    if (typeof this.passwordHash === 'string' && this.passwordHash.startsWith('$2')) {
        return;
    }
    const salt = await bcrypt.genSalt(12);
    this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
    if (!this.isNew) this.passwordChangedAt = new Date(Date.now() - 1000);
});

userSchema.methods.comparePassword = function (candidate) {
    return bcrypt.compare(candidate, this.passwordHash);
};

userSchema.methods.toSafeJSON = function () {
    return {
        id: this._id,
        hospitalId: this.hospitalId,
        name: this.name,
        email: this.email,
        phone: this.phone,
        roles: this.roles,
        departmentIds: this.departmentIds,
        status: this.status,
        emailVerified: this.emailVerified,
        mfaEnabled: this.mfaEnabled,
        lastLoginAt: this.lastLoginAt,
        createdAt: this.createdAt,
    };
};

module.exports = mongoose.model('User', userSchema);