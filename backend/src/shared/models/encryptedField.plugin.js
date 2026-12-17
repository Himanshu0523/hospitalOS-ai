// src/shared/models/encryptedField.plugin.js
const { encrypt, decrypt, isEncrypted } = require('../utils/crypto');

function encryptedFieldPlugin(schema, options = {}) {
    const fields = options.fields || [];
    for (const path of fields) {
        const sp = schema.path(path);
        if (!sp) continue;

        // Capture existing setters (e.g., trim, lowercase) so they run on plaintext BEFORE encrypt()
        const prevSetters = [...(sp.setters || [])];
        sp.setters = [];
        if (sp.options) {
            sp.options.trim = false;
            sp.options.lowercase = false;
        }

        sp.set(function (v) {
            if (v == null || v === '') return v;
            if (typeof v === 'string' && !isEncrypted(v)) {
                for (const fn of prevSetters) {
                    v = fn.call(this, v);
                }
            }
            return encrypt(v);
        });
        sp.get(function (v) {
            return decrypt(v);
        });
    }
}

module.exports = encryptedFieldPlugin;
