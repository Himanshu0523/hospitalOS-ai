
// ABHA number linking (patient ↔ ABHA) and health information exchange (HIE) skeleton.
// In stub mode (no ABDM_ENABLED), returns deterministic simulated responses.

const config = require('./abdm.config');
const Patient = require('../patients/patient.model');
const Encounter = require('../medical-records/encounter.model');
const { NotFoundError, ConflictError } = require('../../shared/errors');

async function linkAbha(hospitalId, patientId, { abhaNumber, abhaAddress, otp }) {
  const patient = await Patient.findOne({ _id: patientId, hospitalId });
  if (!patient) throw new NotFoundError('Patient not found');

  if (!config.enabled) {
    // Stub: persist the ABHA number locally so subsequent queries know the link
    patient.abhaNumber = abhaNumber;
    patient.abhaAddress = abhaAddress;
    patient.abhaLinkedAt = new Date();
    await patient.save();
    return {
      linked: true,
      stub: true,
      message: 'ABDM not enabled — link persisted locally for later real sync',
      abhaNumber, abhaAddress,
    };
  }

  // Real flow would:
  //  1. POST /v1/hip/patients/link/initiate  → get txnId
  //  2. POST /v1/hip/patients/link/verify    → verify OTP → consent artefact
  //  3. Persist consent artefact + linkage
  throw new ConflictError('ABDM real integration not implemented — set up sandbox credentials and wire HTTP calls');
}

async function fetchHealthInformation(hospitalId, patientId, consentArtefactId) {
  const patient = await Patient.findOne({ _id: patientId, hospitalId });
  if (!patient) throw new NotFoundError('Patient not found');

  if (!config.enabled) {
    // Return local summary in FHIR-ish shape so downstream callers see something useful
    const encounters = await Encounter.find({ hospitalId, patientId: patient._id }).limit(20).lean();
    return {
      stub: true,
      consentArtefactId,
      patient: {
        abhaNumber: patient.abhaNumber,
        abhaAddress: patient.abhaAddress,
        name: `${patient.firstName} ${patient.lastName}`,
      },
      encounters: encounters.map((e) => ({
        id: e._id.toString(),
        when: e.createdAt,
        chiefComplaint: e.chiefComplaint,
        diagnosis: e.diagnosis,
      })),
    };
  }

  throw new ConflictError('ABDM HIE not implemented — wire to /v1/hiu/health-information/request');
}

module.exports = { linkAbha, fetchHealthInformation };