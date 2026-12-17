const crypto = require('crypto');
const Hospital = require('../hospitals/hospital.model');
const User = require('../users/user.model');
const Role = require('../roles/role.model');
const Session = require('./session.model');
const PasswordResetToken = require('./passwordResetToken.model');
const EmailVerificationToken = require('./emailVerificationToken.model');
const mfaService = require('./mfa.service');
const securityEventService = require('../security/securityEvent.service');
const config = require('../../config/env');
const { sendEmail } = require('../../config/email');
const emailTemplates = require('../../shared/services/email.templates');

const {
    signAccessToken,
    signRefreshToken,
    verifyRefreshToken,
    hashToken,
    randomToken,
} = require('../../shared/utils/tokens');
const {
    UnauthorizedError,
    NotFoundError,
    ConflictError,
} = require('../../shared/errors');

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

async function issueSession(user, meta = {}) {
    const accessToken = signAccessToken({
        sub: user._id.toString(),
        hid: user.hospitalId.toString(),
        type: 'access',
        jti: crypto.randomUUID(),
    });

    const refreshToken = signRefreshToken({
        sub: user._id.toString(),
        type: 'refresh',
        jti: crypto.randomUUID(),
    });

    const session = await Session.create({
        userId: user._id,
        hospitalId: user.hospitalId,
        refreshTokenHash: hashToken(refreshToken),
        userAgent: meta.userAgent,
        ip: meta.ip,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    });

    return { accessToken, refreshToken, sessionId: session._id.toString() };
}

async function login({ email, password, hospitalCode, mfaToken }, meta = {}) {
    let hospitalId = null;
    if (hospitalCode) {
        const h = await Hospital.findOne({ code: hospitalCode.toUpperCase() });
        if (!h) throw new UnauthorizedError('Invalid credentials');
        hospitalId = h._id;
    }

    const query = { email: email.toLowerCase(), status: 'active' };
    if (hospitalId) query.hospitalId = hospitalId;

    // Password hash is select:false, so explicitly request it
    const user = await User.findOne(query).select('+passwordHash').populate('roles');
    if (!user) throw new UnauthorizedError('Invalid credentials');

    // ── Account lockout check ───────────────────
    if (user.lockedUntil && user.lockedUntil > new Date()) {
        const minutesLeft = Math.ceil((user.lockedUntil - Date.now()) / 60000);
        throw new UnauthorizedError(
            `Account locked. Try again in ${minutesLeft} minute(s).`,
            'ACCOUNT_LOCKED'
        );
    }

    const ok = await user.comparePassword(password);
    if (!ok) {
        // Increment failed attempts. Lock after 5.
        const attempts = (user.failedLoginAttempts || 0) + 1;
        const updates = { failedLoginAttempts: attempts };
        const locked = attempts >= 5;
        if (locked) {
            updates.lockedUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 min lock
            updates.failedLoginAttempts = 0;
        }
        await User.updateOne({ _id: user._id }, updates);

        await securityEventService.record({
            hospitalId: user.hospitalId,
            actorId: user._id,
            actorEmail: user.email,
            type: 'login.failed',
            severity: 'medium',
            ip: meta.ip,
            userAgent: meta.userAgent,
        });

        if (locked) {
            await securityEventService.record({
                hospitalId: user.hospitalId,
                actorId: user._id,
                actorEmail: user.email,
                type: 'login.locked',
                severity: 'high',
                ip: meta.ip,
                userAgent: meta.userAgent,
                metadata: { threshold: 5 },
            });
        }

        throw new UnauthorizedError('Invalid credentials');
    }

    // Success — clear any failure state
    if (user.failedLoginAttempts || user.lockedUntil) {
        await User.updateOne({ _id: user._id }, { failedLoginAttempts: 0, lockedUntil: null });
    }

    // ── MFA gate ─────────────────────────────
    if (user.mfaEnabled) {
        if (!mfaToken) {
            throw new UnauthorizedError('MFA token required', 'MFA_REQUIRED');
        }
        const mfaOk = await mfaService.verifyToken(user._id, mfaToken);
        if (!mfaOk) {
            // Try recovery code
            const rcOk = await mfaService.useRecoveryCode(user._id, mfaToken);
            if (!rcOk) throw new UnauthorizedError('Invalid MFA token', 'MFA_INVALID');
        }
    }

    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });

    const tokens = await issueSession(user, meta);

    await securityEventService.record({
        hospitalId: user.hospitalId,
        actorId: user._id,
        actorEmail: user.email,
        type: 'login.success',
        severity: 'info',
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: { mfa: user.mfaEnabled },
    });

    return { user: user.toSafeJSON(), ...tokens };
}

async function refresh(refreshToken, meta = {}) {
    if (!refreshToken) throw new UnauthorizedError('Refresh token missing', 'NO_REFRESH_TOKEN');

    let payload;
    try {
        payload = verifyRefreshToken(refreshToken);
    } catch {
        throw new UnauthorizedError('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
    }

    const tokenHash = hashToken(refreshToken);
    const session = await Session.findOne({
        userId: payload.sub,
        refreshTokenHash: tokenHash,
        $or: [{ revokedAt: null }, { revokedAt: { $exists: false } }],
    });

    if (!session || session.expiresAt < new Date()) {
        throw new UnauthorizedError('Session expired or revoked', 'SESSION_INVALID');
    }

    const user = await User.findById(payload.sub).populate('roles');
    if (!user || user.status !== 'active') {
        throw new UnauthorizedError('User inactive', 'USER_INACTIVE');
    }

    // Rotate: issue a new session FIRST, then revoke the old one
    const tokens = await issueSession(user, meta);
    session.revokedAt = new Date();
    session.replacedBy = tokens.sessionId;
    await session.save();

    return { user: user.toSafeJSON(), ...tokens };
}

async function logout(refreshToken) {
    if (!refreshToken) return;
    const tokenHash = hashToken(refreshToken);
    await Session.updateOne({ refreshTokenHash: tokenHash }, { revokedAt: new Date() });
}

async function logoutAll(userId) {
    await Session.updateMany(
        { userId, $or: [{ revokedAt: null }, { revokedAt: { $exists: false } }] },
        { revokedAt: new Date() }
    );
}

async function register(input) {
    // Resolve hospital
    let hospitalId = input.hospitalId;
    if (!hospitalId && input.hospitalCode) {
        const h = await Hospital.findOne({ code: input.hospitalCode.toUpperCase() });
        if (!h) throw new NotFoundError('Hospital not found');
        hospitalId = h._id.toString();
    }
    if (!hospitalId) throw new NotFoundError('Hospital required');

    const existing = await User.findOne({
        hospitalId,
        email: input.email.toLowerCase(),
    });
    if (existing) throw new ConflictError('Email already registered in this hospital');

    // Resolve roles
    let roles = [];
    if (input.roleNames && input.roleNames.length) {
        roles = await Role.find({ hospitalId, name: { $in: input.roleNames } });
    } else {
        roles = await Role.find({ hospitalId, name: 'patient' });
    }

    const user = await User.create({
        hospitalId,
        name: input.name,
        email: input.email,
        phone: input.phone,
        passwordHash: input.password,
        roles: roles.map((r) => r._id),
        departmentIds: input.departmentIds || [],
        status: 'active',
    });

    const tokens = await issueSession(user, {});
    await user.populate('roles');
    return { user: user.toSafeJSON(), ...tokens };
}

// ── Password reset ─────────────────────────
async function forgotPassword(email, hospitalCode) {
    let hospitalId = null;
    if (hospitalCode) {
        const h = await Hospital.findOne({ code: hospitalCode.toUpperCase() });
        if (h) hospitalId = h._id;
    }

    const query = { email: email.toLowerCase(), status: 'active' };
    if (hospitalId) query.hospitalId = hospitalId;

    const user = await User.findOne(query);
    // Always return success — never reveal whether the email exists.
    if (!user) return { sent: true };

    const raw = randomToken(32);
    const hash = hashToken(raw);

    // Invalidate previous unused tokens for this user
    await PasswordResetToken.updateMany(
        { userId: user._id, usedAt: null },
        { usedAt: new Date() }
    );

    await PasswordResetToken.create({
        userId: user._id,
        tokenHash: hash,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
    });

    const link = `${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}/reset-password?token=${raw}`;
    const tpl = emailTemplates.passwordReset({ name: user.name || 'there', link });
    await sendEmail({ to: user.email, subject: tpl.subject, text: tpl.text, html: tpl.html }).catch((e) => {
        console.error('[auth] password reset email failed:', e.message);
    });

    return {
        sent: true,
        devToken: process.env.NODE_ENV !== 'production' ? raw : undefined,
    };
}

async function resetPassword(rawToken, newPassword) {
    const hash = hashToken(rawToken);
    const token = await PasswordResetToken.findOne({
        tokenHash: hash,
        usedAt: null,
        expiresAt: { $gt: new Date() },
    });
    if (!token) {
        throw new UnauthorizedError('Invalid or expired reset token', 'INVALID_RESET_TOKEN');
    }

    const user = await User.findById(token.userId);
    if (!user) throw new UnauthorizedError('User not found');

    user.passwordHash = newPassword; // hashed in pre-save hook
    await user.save();

    token.usedAt = new Date();
    await token.save();

    // Revoke all active sessions — password change invalidates all logins
    await logoutAll(user._id);

    return { reset: true };
}

// ── Email verification ──────────────────────
async function sendEmailVerification(userId) {
    const user = await User.findById(userId);
    if (!user) throw new NotFoundError('User not found');
    if (user.emailVerified) return { sent: false, alreadyVerified: true };

    const raw = randomToken(32);
    await EmailVerificationToken.updateMany(
        { userId: user._id, usedAt: null },
        { usedAt: new Date() }
    );
    await EmailVerificationToken.create({
        userId: user._id,
        tokenHash: hashToken(raw),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h
    });

    const link = `${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}/verify-email?token=${raw}`;
    const tpl = emailTemplates.emailVerification({ name: user.name || 'there', link });
    await sendEmail({ to: user.email, subject: tpl.subject, text: tpl.text, html: tpl.html }).catch((e) => {
        console.error('[auth] verify email failed:', e.message);
    });

    return {
        sent: true,
        devToken: process.env.NODE_ENV !== 'production' ? raw : undefined,
    };
}

async function verifyEmail(rawToken) {
    const hash = hashToken(rawToken);
    const token = await EmailVerificationToken.findOne({
        tokenHash: hash,
        usedAt: null,
        expiresAt: { $gt: new Date() },
    });
    if (!token) {
        throw new UnauthorizedError('Invalid or expired verification token', 'INVALID_VERIFY_TOKEN');
    }
    token.usedAt = new Date();
    await token.save();
    await User.updateOne({ _id: token.userId }, { emailVerified: true });
    return { verified: true };
}

module.exports = {
    login,
    refresh,
    logout,
    logoutAll,
    register,
    issueSession,
    forgotPassword,
    resetPassword,
    sendEmailVerification,
    verifyEmail,
};