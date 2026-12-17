
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../users/user.model');
const securityEventService = require('../security/securityEvent.service');
const { NotFoundError, UnauthorizedError, ConflictError } = require('../../shared/errors');

async function generateSecret(userId) {
    const user = await User.findById(userId);
    if (!user) throw new NotFoundError('User not found');
    if (user.mfaEnabled) throw new ConflictError('MFA already enabled');

    const secret = speakeasy.generateSecret({
        name: `HospitalOS (${user.email})`,
        issuer: 'HospitalOS',
        length: 32,
    });

    await User.updateOne({ _id: userId }, { mfaSecret: secret.base32 });

    const qrDataUrl = await QRCode.toDataURL(secret.otpauth_url);

    return {
        base32: secret.base32,
        otpauth_url: secret.otpauth_url,
        qrDataUrl,
    };
}

async function verifyToken(userId, token) {
    const user = await User.findById(userId).select('+mfaSecret');
    if (!user?.mfaSecret) throw new UnauthorizedError('MFA not set up', 'MFA_NOT_SETUP');
    return speakeasy.totp.verify({
        secret: user.mfaSecret,
        encoding: 'base32',
        token,
        window: 1,
    });
}

async function enable(userId, token) {
    const ok = await verifyToken(userId, token);
    if (!ok) throw new UnauthorizedError('Invalid MFA token', 'MFA_INVALID');

    // Generate 8 single-use recovery codes (10 chars each)
    const plainCodes = [];
    const hashCodes = [];
    for (let i = 0; i < 8; i++) {
        const code = crypto.randomBytes(5).toString('hex').toUpperCase();
        plainCodes.push(code);
        const h = await bcrypt.hash(code, 10);
        hashCodes.push(h);
    }

    const user = await User.findByIdAndUpdate(
        userId,
        { mfaEnabled: true, mfaRecoveryCodes: hashCodes },
        { new: true }
    );

    if (user) {
        await securityEventService.record({
            hospitalId: user.hospitalId,
            actorId: userId,
            actorEmail: user.email,
            type: 'mfa.enabled',
            severity: 'high',
        });
    }

    return {
        enabled: true,
        recoveryCodes: plainCodes, // shown ONCE — never retrievable again
    };
}

async function disable(userId, password, token) {
    const user = await User.findById(userId).select('+passwordHash +mfaSecret');
    if (!user) throw new NotFoundError('User not found');

    const pwdOk = await bcrypt.compare(password, user.passwordHash);
    if (!pwdOk) throw new UnauthorizedError('Invalid password');

    if (user.mfaEnabled) {
        const ok = await verifyToken(userId, token);
        if (!ok) throw new UnauthorizedError('Invalid MFA token');
    }

    await User.updateOne(
        { _id: userId },
        { mfaEnabled: false, mfaSecret: null, mfaRecoveryCodes: null }
    );

    await securityEventService.record({
        hospitalId: user.hospitalId,
        actorId: userId,
        actorEmail: user.email,
        type: 'mfa.disabled',
        severity: 'high',
    });

    return { disabled: true };
}

async function useRecoveryCode(userId, code) {
    const user = await User.findById(userId).select('+mfaRecoveryCodes');
    if (!user?.mfaRecoveryCodes?.length) throw new UnauthorizedError('No recovery codes');

    const upper = code.toUpperCase();
    for (let i = 0; i < user.mfaRecoveryCodes.length; i++) {
        const ok = await bcrypt.compare(upper, user.mfaRecoveryCodes[i]);
        if (ok) {
            // Consume the code
            user.mfaRecoveryCodes.splice(i, 1);
            await User.updateOne({ _id: userId }, { mfaRecoveryCodes: user.mfaRecoveryCodes });
            return true;
        }
    }
    return false;
}

module.exports = { generateSecret, verifyToken, enable, disable, useRecoveryCode };