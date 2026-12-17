
// Simple OTP store backed by Redis (SET with TTL).
// Used for phone verification and 2nd-factor scenarios.

const redis = require('../../config/redis');
const { randomToken } = require('../../shared/utils/tokens');
const { sendSms } = require('../../config/sms');
const { UnauthorizedError } = require('../../shared/errors');

const OTP_TTL_SECONDS = 5 * 60; // 5 minutes

function key(purpose, phone) {
    return `otp:${purpose}:${phone}`;
}

async function requestOtp(purpose, phone) {
    // Generate a 6-digit numeric code
    const code = String(Math.floor(100000 + Math.random() * 900000));
    await redis.set(key(purpose, phone), code, 'EX', OTP_TTL_SECONDS);

    await sendSms({ to: phone, body: `Your HospitalOS code is ${code}. Valid for 5 minutes.` });
    return {
        sent: true,
        devCode: process.env.NODE_ENV !== 'production' ? code : undefined,
    };
}

async function verifyOtp(purpose, phone, code) {
    const stored = await redis.get(key(purpose, phone));
    if (!stored || stored !== String(code)) {
        throw new UnauthorizedError('Invalid or expired OTP', 'OTP_INVALID');
    }
    await redis.del(key(purpose, phone));
    return { verified: true };
}

module.exports = { requestOtp, verifyOtp };