
// Usage:
//   schema.plugin(encryptedFieldPlugin, { fields: ['phone', 'email', 'address.line1'] });
// Or per-field with a `get`/`set` transformer:
//   phone: { type: String, set: encryptSetter, get: decryptGetter, select: true }
// This plugin does the simpler path: wraps named paths with encrypt-on-set, decrypt-on-get.

const { encrypt, decrypt } = require('../utils/crypto');

function encryptedFieldPlugin(schema, options = {}) {
    const fields = options.fields || [];

    for (const path of fields) {
        const sp = schema.path(path);
        if (!sp) continue;

        sp.set(function (v) {
            return encrypt(v);
        });

        sp.get(function (v) {
            return decrypt(v);
        });

        // Make sure encrypted fields are included by default
        // (Do not set select: false — they're returned but still encrypted in transit if the client treats them as opaque.
        //  For extra safety, add select: false and explicitly request them when needed.)
    }
}

module.exports = encryptedFieldPlugin;