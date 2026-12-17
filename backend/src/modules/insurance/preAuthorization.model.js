const mongoose = require('mongoose');

const preAuthorizationSchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    policyId: { type: mongoose.Schema.Types.ObjectId, ref: 'InsurancePolicy', required: true },
    admissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission' },
    requestNumber: { type: String, required: true },
    procedureDescription: { type: String, required: true },
    procedureCode: String,                   // ICD-10-PCS or CPT
    diagnosis: String,
    diagnosisCode: String,                   // ICD-10
    requestedAmount: { type: Number, required: true, min: 0 },
    approvedAmount: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['draft','submitted','under_review','approved','partially_approved','rejected','expired','cancelled'],
      default: 'draft',
      index: true,
    },
    authorizationNumber: String,             // from insurer
    authorizationDate: Date,
    validFrom: Date,
    validTo: Date,
    approvedProcedures: [String],
    rejectionReason: String,
    submittedAt: Date,
    decidedAt: Date,
    documents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],
    notes: String,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

preAuthorizationSchema.index({ hospitalId: 1, requestNumber: 1 }, { unique: true });
preAuthorizationSchema.index({ hospitalId: 1, patientId: 1, status: 1 });

module.exports = mongoose.model('PreAuthorization', preAuthorizationSchema);