
const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const DicomStudy = require('./dicom.model');

const router = express.Router();
router.use(authenticate, tenantScope);

const studySchema = z.object({
    patientId: z.string(),
    radiologyOrderId: z.string().optional(),
    studyInstanceUID: z.string().min(10).max(100),
    seriesInstanceUID: z.string().max(100).optional(),
    accessionNumber: z.string().max(60).optional(),
    modality: z.string().max(20).optional(),
    bodyPart: z.string().max(60).optional(),
    studyDate: z.coerce.date().optional(),
    description: z.string().max(300).optional(),
    numberOfSeries: z.coerce.number().int().optional(),
    numberOfInstances: z.coerce.number().int().optional(),
    pacsUrl: z.string().url().optional(),
    previewDocumentId: z.string().optional(),
    dicomDocumentId: z.string().optional(),
});

router.get('/', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try {
        const q = { hospitalId: req.hospitalId };
        if (req.query.patientId) q.patientId = req.query.patientId;
        if (req.query.modality) q.modality = req.query.modality;
        if (req.query.from || req.query.to) {
            q.studyDate = {};
            if (req.query.from) q.studyDate.$gte = new Date(req.query.from);
            if (req.query.to) q.studyDate.$lte = new Date(req.query.to);
        }
        res.json({ success: true, data: { items: await DicomStudy.find(q).sort({ studyDate: -1 }).limit(200).lean() } });
    } catch (e) { next(e); }
});

router.post('/', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), validateRequest({ body: studySchema }), async (req, res, next) => {
    try { res.status(201).json({ success: true, data: await DicomStudy.create({ ...req.body, hospitalId: req.hospitalId }) }); }
    catch (e) { next(e); }
});

// Proxy: forward to a configured PACS (Orthanc) URL if present
router.get('/:studyInstanceUID/wado', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try {
        const study = await DicomStudy.findOne({
            hospitalId: req.hospitalId,
            studyInstanceUID: req.params.studyInstanceUID,
        }).lean();
        if (!study) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Study not found' } });
        if (!study.pacsUrl) {
            return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'No PACS URL for this study' } });
        }
        // Redirect to the PACS viewer URL (WADO-style — the PACS handles auth via its own session)
        res.json({ success: true, data: { viewerUrl: study.pacsUrl } });
    } catch (e) { next(e); }
});

module.exports = router;