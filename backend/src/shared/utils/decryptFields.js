// src/shared/utils/decryptFields.js
const { decrypt } = require('./crypto');

function decryptFields(obj, paths) {
    if (!obj) return obj;
    const out = { ...obj };
    for (const p of paths) {
        const parts = p.split('.');
        let cursor = out;
        let ok = true;
        for (let i = 0; i < parts.length - 1; i++) {
            if (cursor[parts[i]] == null) {
                ok = false;
                break;
            }
            cursor[parts[i]] = { ...cursor[parts[i]] };
            cursor = cursor[parts[i]];
        }
        if (!ok) continue;
        const last = parts[parts.length - 1];
        if (cursor[last] != null) cursor[last] = decrypt(cursor[last]);
    }
    return out;
}

const PATIENT_PHI_PATHS = [
    'phone', 'email',
    'address.line1', 'address.line2',
    'emergencyContact.name', 'emergencyContact.phone',
];

module.exports = { decryptFields, PATIENT_PHI_PATHS };
