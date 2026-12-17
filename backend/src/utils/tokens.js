const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../../config/env');

function signAccessToken(payload) {
    return jwt.sign(payload, config.jwt.accessSecret, {
        expiresIn: config.jwt.accessExpiresIn,
    });
}

function signRefreshToken(payload) {
    return jwt.sign(payload, config.jwt.refreshSecret, {
        expiresIn: config.jwt.refreshExpiresIn,
    });
}

function verifyAccessToken(token) {
    return jwt.verify(token, config.jwt.accessSecret);
}

function verifyRefreshToken(token) {
    return jwt.verify(token, config.jwt.refreshSecret);
}

function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

function randomToken(bytes = 48) {
    return crypto.randomBytes(bytes).toString('hex');
}

module.exports = {
    signAccessToken,
    signRefreshToken,
    verifyAccessToken,
    verifyRefreshToken,
    hashToken,
    randomToken,
};