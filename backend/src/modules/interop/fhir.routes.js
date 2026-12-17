const express = require('express');
const authenticate = require('../../middleware/authenticate');
const tenantScope = require('../../middleware/tenantScope');
const Patient = require('../patients/patient.model');
const Encounter = require('../medical-records/encounter.model');
const LabOrder = require('../laboratory/labOrder.model');
const mapper = require('./fhir.mapper');

const router = express.Router();
router.use(authenticate, tenantScope);

// FHIR R4 — Patient
router.get('/Patient', async (req, res, next) => {
    try {
        const items = await Patient.find({ hospitalId: req.hospitalId, status: 'active' }).limit(100).lean();
        res.json(mapper.bundle(items.map(mapper.patientToFhir)));
    } catch (e) { next(e); }
});

router.get('/Patient/:id', async (req, res, next) => {
    try {
        const p = await Patient.findOne({ _id: req.params.id, hospitalId: req.hospitalId }).lean();
        if (!p) return res.status(404).json({ resourceType: 'OperationOutcome', issue: [{ severity: 'error', code: 'not-found' }] });
        res.json(mapper.patientToFhir(p));
    } catch (e) { next(e); }
});

// FHIR R4 — Encounter
router.get('/Encounter', async (req, res, next) => {
    try {
        const q = { hospitalId: req.hospitalId };
        if (req.query.patient) q.patientId = req.query.patient.replace('Patient/', '');
        const items = await Encounter.find(q).limit(100).lean();
        res.json(mapper.bundle(items.map(mapper.encounterToFhir)));
    } catch (e) { next(e); }
});

// FHIR R4 — Observation (lab results)
router.get('/Observation', async (req, res, next) => {
    try {
        const q = { hospitalId: req.hospitalId };
        if (req.query.patient) q.patientId = req.query.patient.replace('Patient/', '');
        const items = await LabOrder.find(q).limit(100).lean();
        res.json(mapper.bundle(items.map(mapper.labResultToObservation)));
    } catch (e) { next(e); }
});

module.exports = router;