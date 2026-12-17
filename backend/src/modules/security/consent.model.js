const mongoose = require('mongoose');

const consentSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        type: {
            type: String,
            enum: ['treatment','data_sharing','research','photography','surgery','anaesthesia','blood_transfusion','abdm'],
            required: true,
        },
        granted: { type: Boolean, required: true },
        grantedAt: Date,
        grantedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // if signed by staff on patient's behalf
        patientSignatureRef: String,            // reference to a document/signature file
        witnessName: String,
        witnessSignatureRef: String,
        validFrom: Date,
        validTo: Date,
        revokedAt: Date,
        revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        revocationReason: String,
        notes: String,
        purpose: { type: String, maxlength: 200 },   // e.g. 'treatment', 'insurance_claim'
        recipientId: { type: String },               // hospitalId / provider / HIU
        consentArtefactId: { type: String },         // ABDM consent artefact reference
    },
    { timestamps: true }
);

consentSchema.index({ hospitalId: 1, patientId: 1, type: 1, granted: 1 });
consentSchema.index({ hospitalId: 1, patientId: 1, revokedAt: 1 });

module.exports = mongoose.model('Consent', consentSchema);