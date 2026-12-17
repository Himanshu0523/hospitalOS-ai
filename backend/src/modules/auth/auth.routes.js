const express = require('express');
const controller = require('./auth.controller');
const authService = require('./auth.service');
const mfaService = require('./mfa.service');
const Session = require('./session.model');
const authenticate = require('../../middleware/authenticate');
const validateRequest = require('../../middleware/validateRequest');
const { authLimiter, sensitiveLimiter } = require('../../middleware/rateLimiter');
const otpService = require('./otp.service');
const {
    loginSchema,
    registerSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    verifyEmailSchema,
    mfaEnableSchema,
} = require('./auth.validation');

const router = express.Router();

// ── Core session & account routes ──────────────────────────────

/**
 * @swagger
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Login with email and password
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, format: email, example: admin@demo.test }
 *               password: { type: string, example: Admin@12345 }
 *               hospitalCode: { type: string, example: HOSP001 }
 *               mfaToken: { type: string }
 *     responses:
 *       200: { description: Login success — returns access token + sets refresh cookie }
 *       401: { description: Invalid credentials or MFA required }
 */
router.post('/login', authLimiter, validateRequest({ body: loginSchema }), controller.login);

/**
 * @swagger
 * /auth/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Rotate refresh token cookie and issue a new access token
 *     security: []
 *     responses:
 *       200: { description: Returns new accessToken and rotates HttpOnly refresh cookie }
 *       401: { description: Missing, expired, or revoked refresh token }
 */
router.post('/refresh', authLimiter, controller.refresh);

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Revoke current refresh session and clear cookie
 *     security: []
 *     responses:
 *       200: { description: Logged out }
 */
router.post('/logout', controller.logout);

/**
 * @swagger
 * /auth/logout-all:
 *   post:
 *     tags: [Auth]
 *     summary: Revoke all active sessions for the current user
 *     responses:
 *       200: { description: All sessions revoked }
 *       401: { description: Unauthorized }
 */
router.post('/logout-all', authenticate, controller.logoutAll);

/**
 * @swagger
 * /auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new user account in a hospital tenant
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, password, hospitalCode]
 *             properties:
 *               name: { type: string }
 *               email: { type: string, format: email }
 *               password: { type: string }
 *               hospitalCode: { type: string }
 *     responses:
 *       201: { description: User registered }
 *       409: { description: Email already registered }
 */
router.post('/register', authLimiter, validateRequest({ body: registerSchema }), controller.register);

/**
 * @swagger
 * /auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Get current authenticated user profile, roles, and permissions
 *     responses:
 *       200: { description: Current user profile }
 *       401: { description: Unauthorized }
 */
router.get('/me', authenticate, controller.me);

// ── Password reset ─────────────────────────────────────────────

/**
 * @swagger
 * /auth/forgot-password:
 *   post:
 *     tags: [Auth]
 *     summary: Request a password reset link (returns devToken outside production)
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email: { type: string, format: email }
 *               hospitalCode: { type: string }
 *     responses:
 *       200: { description: Reset email dispatched if account exists }
 */
router.post(
    '/forgot-password',
    sensitiveLimiter,
    validateRequest({ body: forgotPasswordSchema }),
    async (req, res, next) => {
        try {
            const result = await authService.forgotPassword(req.body.email, req.body.hospitalCode);
            res.json({ success: true, data: result });
        } catch (e) { next(e); }
    }
);

/**
 * @swagger
 * /auth/reset-password:
 *   post:
 *     tags: [Auth]
 *     summary: Reset password using a single-use reset token
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, newPassword]
 *             properties:
 *               token: { type: string }
 *               newPassword: { type: string }
 *     responses:
 *       200: { description: Password updated and existing sessions revoked }
 *       401: { description: Invalid or expired reset token }
 */
router.post(
    '/reset-password',
    sensitiveLimiter,
    validateRequest({ body: resetPasswordSchema }),
    async (req, res, next) => {
        try {
            const result = await authService.resetPassword(req.body.token, req.body.newPassword);
            res.json({ success: true, data: result });
        } catch (e) { next(e); }
    }
);

// ── Email verification ─────────────────────────────────────────

/**
 * @swagger
 * /auth/verify-email:
 *   post:
 *     tags: [Auth]
 *     summary: Verify user email address with verification token
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token]
 *             properties:
 *               token: { type: string }
 *     responses:
 *       200: { description: Email verified }
 *       401: { description: Invalid or expired token }
 */
router.post(
    '/verify-email',
    sensitiveLimiter,
    validateRequest({ body: verifyEmailSchema }),
    async (req, res, next) => {
        try {
            const result = await authService.verifyEmail(req.body.token);
            res.json({ success: true, data: result });
        } catch (e) { next(e); }
    }
);

/**
 * @swagger
 * /auth/send-verification:
 *   post:
 *     tags: [Auth]
 *     summary: Send email verification link to current user
 *     responses:
 *       200: { description: Verification email sent }
 */
router.post(
    '/send-verification',
    authenticate,
    async (req, res, next) => {
        try {
            const result = await authService.sendEmailVerification(req.user.id);
            res.json({ success: true, data: result });
        } catch (e) { next(e); }
    }
);

// ── TOTP MFA ───────────────────────────────────────────────────

/**
 * @swagger
 * /auth/mfa/setup:
 *   post:
 *     tags: [Auth]
 *     summary: Generate a TOTP secret and otpauth QR URI for MFA setup
 *     responses:
 *       200: { description: Returns secret and otpauthUrl }
 */
router.post('/mfa/setup', authenticate, async (req, res, next) => {
    try {
        const data = await mfaService.generateSecret(req.user.id);
        res.json({ success: true, data });
    } catch (e) { next(e); }
});

/**
 * @swagger
 * /auth/mfa/enable:
 *   post:
 *     tags: [Auth]
 *     summary: Verify TOTP code and enable MFA on the user account
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token]
 *             properties:
 *               token: { type: string, example: "123456" }
 *     responses:
 *       200: { description: MFA enabled with backup codes }
 */
router.post(
    '/mfa/enable',
    authenticate,
    validateRequest({ body: mfaEnableSchema }),
    async (req, res, next) => {
        try {
            const data = await mfaService.enable(req.user.id, req.body.token);
            res.json({ success: true, data });
        } catch (e) { next(e); }
    }
);

/**
 * @swagger
 * /auth/mfa/disable:
 *   post:
 *     tags: [Auth]
 *     summary: Disable TOTP MFA after verifying password and current TOTP code
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [password, token]
 *             properties:
 *               password: { type: string }
 *               token: { type: string }
 *     responses:
 *       200: { description: MFA disabled }
 */
router.post('/mfa/disable', authenticate, async (req, res, next) => {
    try {
        const { password, token } = req.body;
        const data = await mfaService.disable(req.user.id, password, token);
        res.json({ success: true, data });
    } catch (e) { next(e); }
});

// ── Session device management ──────────────────────────────────

/**
 * @swagger
 * /auth/sessions:
 *   get:
 *     tags: [Auth]
 *     summary: List active device sessions for the authenticated user
 *     responses:
 *       200: { description: List of active sessions }
 */
router.get('/sessions', authenticate, async (req, res, next) => {
    try {
        const items = await Session.find({
            userId: req.user.id,
            $or: [{ revokedAt: null }, { revokedAt: { $exists: false } }],
            expiresAt: { $gt: new Date() },
        })
            .sort({ createdAt: -1 })
            .select('-refreshTokenHash')
            .lean();

        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

/**
 * @swagger
 * /auth/sessions/{id}:
 *   delete:
 *     tags: [Auth]
 *     summary: Revoke a specific device session by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Session revoked }
 *       404: { description: Session not found }
 */
router.delete('/sessions/:id', authenticate, async (req, res, next) => {
    try {
        const s = await Session.findOne({ _id: req.params.id, userId: req.user.id });
        if (!s) {
            return res.status(404).json({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Session not found' },
            });
        }
        s.revokedAt = new Date();
        await s.save();
        res.json({ success: true, data: { revoked: true } });
    } catch (e) { next(e); }
});

// ── Phone OTP ──────────────────────────────────────────────────

/**
 * @swagger
 * /auth/otp/request:
 *   post:
 *     tags: [Auth]
 *     summary: Request a one-time SMS verification code
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [purpose, phone]
 *             properties:
 *               purpose: { type: string, example: patient_verify }
 *               phone: { type: string, example: "+919999999999" }
 *     responses:
 *       200: { description: OTP dispatched }
 */
router.post('/otp/request', async (req, res, next) => {
    try {
        const { purpose, phone } = req.body;
        if (!purpose || !phone) {
            return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'purpose and phone required' } });
        }
        const data = await otpService.requestOtp(purpose, phone);
        res.json({ success: true, data });
    } catch (e) { next(e); }
});

/**
 * @swagger
 * /auth/otp/verify:
 *   post:
 *     tags: [Auth]
 *     summary: Verify a phone OTP code
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [purpose, phone, code]
 *             properties:
 *               purpose: { type: string }
 *               phone: { type: string }
 *               code: { type: string }
 *     responses:
 *       200: { description: OTP verified }
 */
router.post('/otp/verify', async (req, res, next) => {
    try {
        const { purpose, phone, code } = req.body;
        const data = await otpService.verifyOtp(purpose, phone, code);
        res.json({ success: true, data });
    } catch (e) { next(e); }
});

module.exports = router;