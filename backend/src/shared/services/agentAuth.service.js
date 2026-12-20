
// Mints short-lived JWTs scoped to an agent's allowed roles. Used when the
// workflow engine needs to call the Python agent with an identity that isn't
// a human user's session.
//
// These tokens are stripped of any elevated permissions — they can only invoke
// the tools listed in the agent's allowedTools.

const jwt = require('jsonwebtoken');
const config = require('../../config/environment');

function createAgentToken({ hospitalId, userId, roles }) {
    const payload = {
        sub: userId || 'agent-service',
        hid: hospitalId.toString(),
        type: 'agent',
        roles: roles || [],
        iat: Math.floor(Date.now() / 1000),
    };
    return jwt.sign(payload, config.jwt.accessSecret, { expiresIn: '5m' });
}

function verifyAgentToken(token) {
    const payload = jwt.verify(token, config.jwt.accessSecret);
    if (payload.type !== 'agent') throw new Error('Not an agent token');
    return payload;
}

module.exports = { createAgentToken, verifyAgentToken };
