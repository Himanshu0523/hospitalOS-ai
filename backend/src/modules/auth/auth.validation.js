// src/modules/auth/auth.validation.js
const { z } = require('zod');

const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1).max(128),
    hospitalCode: z.string().optional(), // for multi-tenant login
    // Accepts either a 6-digit TOTP code or a 10-character hex recovery code
    mfaToken: z.string().regex(/^(\d{6}|[A-Fa-f0-9]{10})$/).optional(),
});

const refreshSchema = z.object({}).optional(); // token comes from cookie

const registerSchema = z.object({
    hospitalId: z.string().optional(), // server may resolve by code
    hospitalCode: z.string().optional(),
    name: z.string().min(2).max(100),
    email: z.string().email(),
    phone: z.string().min(6).max(20).optional(),
    password: z.string().min(8).max(128),
    roleNames: z.array(z.string()).optional(), // e.g. ['doctor']
    departmentIds: z.array(z.string()).optional(),
});

const forgotPasswordSchema = z.object({
    email: z.string().email(),
    hospitalCode: z.string().optional(),
});

const resetPasswordSchema = z.object({
    token: z.string().min(20).max(200),
    newPassword: z.string().min(8).max(128),
});

const verifyEmailSchema = z.object({
    token: z.string().min(20).max(200),
});

const mfaSetupSchema = z.object({}).optional();

const mfaEnableSchema = z.object({
    token: z.string().length(6).regex(/^\d{6}$/),
});

const mfaVerifySchema = z.object({
    token: z.string().length(6).regex(/^\d{6}$/),
});

module.exports = {
    loginSchema,
    refreshSchema,
    registerSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    verifyEmailSchema,
    mfaSetupSchema,
    mfaEnableSchema,
    mfaVerifySchema,
    // Backwards-compatible aliases if referenced elsewhere
    forgotSchema: forgotPasswordSchema,
    resetSchema: resetPasswordSchema,
    verifySchema: verifyEmailSchema,
};