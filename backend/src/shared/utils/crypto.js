// src/shared/utils/crypto.js
// AES-256-GCM field-level encryption. Keyed by PHI_ENCRYPTION_KEY (32 bytes hex).
// Ciphertext format: "enc:v1:<base64(iv|tag|ciphertext)>"
const crypto = require('crypto');

const PREFIX = 'enc:v1:';
let key = null;

function getKey() {
    if (key) return key;
    const hex = process.env.PHI_ENCRYPTION_KEY;
    if (!hex || hex.length < 64) {
        throw new Error('PHI_ENCRYPTION_KEY must be set (64-char hex = 32 bytes)');
    }
    key = Buffer.from(hex, 'hex');
    if (key.length !== 32) throw new Error('PHI_ENCRYPTION_KEY must decode to 32 bytes');
    return key;
}

function encrypt(plain) {
    if (plain == null || plain === '') return plain;
    if (isEncrypted(plain)) return plain; // already encrypted — idempotent
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
    const ct = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return PREFIX + Buffer.concat([iv, tag, ct]).toString('base64');
}

function decrypt(value) {
    if (value == null || value === '') return value;
    if (!isEncrypted(value)) return value; // pass through plaintext (legacy)
    const payload = Buffer.from(value.slice(PREFIX.length), 'base64');
    const iv = payload.subarray(0, 12);
    const tag = payload.subarray(12, 28);
    const ct = payload.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
}

function isEncrypted(value) {
    return typeof value === 'string' && value.startsWith(PREFIX);
}

module.exports = { encrypt, decrypt, isEncrypted };
