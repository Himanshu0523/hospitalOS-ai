const mongoose = require('mongoose');
const { encrypt, decrypt } = require('../../shared/utils/crypto'); // adjust path to wherever your PHI encryption helper lives

const integrationConnectionSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        provider: {
        type: String,
            enum: ['whatsapp','google_calendar','n8n','slack','teams','webhook'],
            required: true,
            index: true,
        },
        name: { type: String, required: true },                   // human label
        credentials: { type: Object, required: true },            // ENCRYPTED — stored via encryptedField plugin
        config: { type: Object, default: {} },                    // non-secret config (phone number ID, calendar ID, etc.)
        enabled: { type: Boolean, default: true, index: true },
        lastUsedAt: Date,
        lastError: String,
        lastErrorAt: Date,
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

integrationConnectionSchema.index({ hospitalId: 1, provider: 1 }, { unique: true });

integrationConnectionSchema.pre('save', function (next) {
    if (this.isModified('credentials') && this.credentials && typeof this.credentials === 'object') {
        const json = JSON.stringify(this.credentials);
        this.credentials = { _enc: encrypt(json) };
    }
    next();
});

// Decrypt credentials when reading from MongoDB
integrationConnectionSchema.post('init', function (doc) {
    if (doc.credentials && doc.credentials._enc) {
        try {
            doc.credentials = JSON.parse(decrypt(doc.credentials._enc));
        } catch (e) {
            // Leave encrypted if decrypt fails — caller will get an error
        }
    }
});

module.exports = mongoose.model('IntegrationConnection', integrationConnectionSchema);