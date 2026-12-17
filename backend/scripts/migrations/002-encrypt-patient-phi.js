
// Encrypts patient PHI fields for all existing rows that are still plaintext
// and populates the HMAC-SHA256 phoneHash blind index for exact-match lookups.
const crypto = require('crypto');
const { encrypt, decrypt, isEncrypted } = require('../../src/shared/utils/crypto');

const PATHS = [
    'phone', 'email',
    'address.line1', 'address.line2',
    'emergencyContact.name', 'emergencyContact.phone',
];

function computePhoneHash(plainPhone) {
    const hex = process.env.PHI_ENCRYPTION_KEY;
    if (!hex || hex.length < 64) {
        throw new Error('PHI_ENCRYPTION_KEY must be set (64-char hex = 32 bytes)');
    }
    const key = Buffer.from(hex, 'hex');
    return crypto.createHmac('sha256', key).update(String(plainPhone).trim()).digest('hex');
}

module.exports.up = async ({ db }) => {
    let modified = 0;
    const cursor = db.collection('patients').find({});

    for await (const doc of cursor) {
        const updates = {};

        for (const p of PATHS) {
            const parts = p.split('.');
            const val = parts.reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), doc);
            if (val != null && val !== '' && !isEncrypted(val)) {
                updates[p] = encrypt(val);
            }
        }

        // Backfill phoneHash blind index whenever phone exists and phoneHash is missing
        if (doc.phone != null && doc.phone !== '' && !doc.phoneHash) {
            const plainPhone = isEncrypted(doc.phone) ? decrypt(doc.phone) : doc.phone;
            updates.phoneHash = computePhoneHash(plainPhone);
        }

        if (Object.keys(updates).length > 0) {
            await db.collection('patients').updateOne({ _id: doc._id }, { $set: updates });
            modified++;
        }
    }

    console.log(`  encrypted PHI and backfilled phoneHash for ${modified} patient(s)`);
};
