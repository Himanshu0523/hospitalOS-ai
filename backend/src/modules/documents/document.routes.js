// src/modules/documents/document.routes.js
const express = require('express');
const authenticate = require('../../middleware/authenticate');
const tenantScope = require('../../middleware/tenantScope');
const upload = require('../../middleware/upload');

const service = require('./document.service');
const pdfService = require('./pdf.service');
const Document = require('./document.model');
const storage = require('../../config/storage');
const auditService = require('../audit/audit.service');

const Invoice = require('../billing/invoice.model');
const Prescription = require('../prescriptions/prescription.model');
const Admission = require('../admissions/admission.model');
const LabOrder = require('../laboratory/labOrder.model');
const Patient = require('../patients/patient.model');
const User = require('../users/user.model');

const router = express.Router();
router.use(authenticate, tenantScope);

function audit(req, action, resourceId, extra = {}) {
    auditService.record({
        hospitalId: req.hospitalId,
        actorId: req.user.id,
        actorRole: req.user.roles,
        action,
        resourceType: 'Document',
        resourceId,
        ip: req.ip,
        userAgent: req.headers['user-agent'],
        requestId: req.id,
        metadata: extra,
    });
}

// Generate + return PDF + persist as document
async function generateAndPersist(req, { resourceType, resourceId, category, filename, buffer }) {
    const key = storage.buildKey(req.hospitalId, resourceType, resourceId, filename);
    await storage.putObject({ key, buffer, contentType: 'application/pdf' });

    const d = await Document.create({
        hospitalId: req.hospitalId,
        resourceType,
        resourceId,
        category,
        originalName: filename,
        mimeType: 'application/pdf',
        sizeBytes: buffer.length,
        storageKey: key,
        sha256: storage.sha256(buffer),
        version: 1,
        isLatest: true,
        uploadedBy: req.user.id,
        notes: 'Auto-generated',
    });

    audit(req, 'document.generate', d._id, { category });
    return d;
}

/**
 * @swagger
 * /documents:
 *   get:
 *     tags: [Documents]
 *     summary: List documents filtered by resource type and ID
 *     parameters:
 *       - in: query
 *         name: resourceType
 *         schema: { type: string, example: patient }
 *       - in: query
 *         name: resourceId
 *         schema: { type: string }
 *     responses:
 *       200: { description: List of matching documents }
 */
router.get('/', async (req, res, next) => {
    try {
        const items = await service.list(req.hospitalId, {
            resourceType: req.query.resourceType,
            resourceId: req.query.resourceId,
        });
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

/**
 * @swagger
 * /documents:
 *   post:
 *     tags: [Documents]
 *     summary: Upload a file (validates MIME/magic bytes and creates a new version if category exists)
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file, category]
 *             properties:
 *               file: { type: string, format: binary }
 *               resourceType: { type: string, default: other, example: patient }
 *               resourceId: { type: string }
 *               category: { type: string, example: id_proof }
 *               notes: { type: string }
 *               tags: { type: string, description: JSON-encoded array of tags }
 *     responses:
 *       201: { description: Uploaded document metadata }
 *       400: { description: Disallowed file type or magic-byte mismatch }
 */
router.post('/', upload.single('file'), async (req, res, next) => {
    try {
        const d = await service.upload(req.hospitalId, req.user.id, {
            resourceType: req.body.resourceType || 'other',
            resourceId: req.body.resourceId,
            category: req.body.category,
            file: req.file,
            notes: req.body.notes,
            tags: req.body.tags ? JSON.parse(req.body.tags) : undefined,
        });
        audit(req, 'document.upload', d._id, { category: d.category });
        res.status(201).json({ success: true, data: d });
    } catch (e) { next(e); }
});

// ── PDF Generation Endpoints (Task 4.8) ──────────────────────────

/**
 * @swagger
 * /documents/generate/invoice/{id}:
 *   post:
 *     tags: [Documents]
 *     summary: Generate and persist an Invoice PDF with a signed download URL
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Generated PDF document metadata and signed URL }
 *       404: { description: Invoice not found }
 */
router.post('/generate/invoice/:id', async (req, res, next) => {
    try {
        const inv = await Invoice.findOne({ _id: req.params.id, hospitalId: req.hospitalId }).lean();
        if (!inv) {
            return res.status(404).json({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Invoice not found' },
            });
        }
        const patient = await Patient.findOne({ _id: inv.patientId, hospitalId: req.hospitalId }).lean();

        const buf = await pdfService.generateInvoicePDF({ patient, invoice: inv });
        const doc = await generateAndPersist(req, {
            resourceType: 'invoice',
            resourceId: inv._id,
            category: 'invoice',
            filename: `${inv.invoiceNumber}.pdf`,
            buffer: buf,
        });

        const signed = await storage.getSignedDownloadUrl(doc.storageKey);
        res.json({ success: true, data: { document: doc, ...signed } });
    } catch (e) { next(e); }
});

/**
 * @swagger
 * /documents/generate/prescription/{id}:
 *   post:
 *     tags: [Documents]
 *     summary: Generate and persist a Prescription PDF with a signed download URL
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Generated PDF document metadata and signed URL }
 *       404: { description: Prescription not found }
 */
router.post('/generate/prescription/:id', async (req, res, next) => {
    try {
        const rx = await Prescription.findOne({ _id: req.params.id, hospitalId: req.hospitalId }).lean();
        if (!rx) {
            return res.status(404).json({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Prescription not found' },
            });
        }
        const [patient, doctor] = await Promise.all([
            Patient.findOne({ _id: rx.patientId, hospitalId: req.hospitalId }).lean(),
            User.findById(rx.doctorId, 'name email').lean(),
        ]);

        const buf = await pdfService.generatePrescriptionPDF({ patient, doctor, prescription: rx });
        const doc = await generateAndPersist(req, {
            resourceType: 'prescription',
            resourceId: rx._id,
            category: 'prescription',
            filename: `prescription-${rx._id}.pdf`,
            buffer: buf,
        });

        const signed = await storage.getSignedDownloadUrl(doc.storageKey);
        res.json({ success: true, data: { document: doc, ...signed } });
    } catch (e) { next(e); }
});

/**
 * @swagger
 * /documents/generate/discharge/{id}:
 *   post:
 *     tags: [Documents]
 *     summary: Generate and persist a Discharge Summary PDF with a signed download URL
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Generated PDF document metadata and signed URL }
 *       404: { description: Admission not found }
 */
router.post('/generate/discharge/:id', async (req, res, next) => {
    try {
        const adm = await Admission.findOne({ _id: req.params.id, hospitalId: req.hospitalId }).lean();
        if (!adm) {
            return res.status(404).json({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Admission not found' },
            });
        }
        const [patient, doctor] = await Promise.all([
            Patient.findOne({ _id: adm.patientId, hospitalId: req.hospitalId }).lean(),
            User.findById(adm.doctorId, 'name email').lean(),
        ]);

        const buf = await pdfService.generateDischargeSummaryPDF({ patient, doctor, admission: adm });
        const doc = await generateAndPersist(req, {
            resourceType: 'discharge_summary',
            resourceId: adm._id,
            category: 'discharge',
            filename: `discharge-${adm.admissionNumber}.pdf`,
            buffer: buf,
        });

        const signed = await storage.getSignedDownloadUrl(doc.storageKey);
        res.json({ success: true, data: { document: doc, ...signed } });
    } catch (e) { next(e); }
});

/**
 * @swagger
 * /documents/generate/lab-report/{id}:
 *   post:
 *     tags: [Documents]
 *     summary: Generate and persist a verified Lab Report PDF with a signed download URL
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Generated PDF document metadata and signed URL }
 *       404: { description: Lab order not found }
 */
router.post('/generate/lab-report/:id', async (req, res, next) => {
    try {
        const lab = await LabOrder.findOne({ _id: req.params.id, hospitalId: req.hospitalId }).lean();
        if (!lab) {
            return res.status(404).json({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Lab order not found' },
            });
        }
        const [patient, doctor] = await Promise.all([
            Patient.findOne({ _id: lab.patientId, hospitalId: req.hospitalId }).lean(),
            User.findById(lab.doctorId, 'name email').lean(),
        ]);

        const buf = await pdfService.generateLabReportPDF({ patient, doctor, labOrder: lab });
        const doc = await generateAndPersist(req, {
            resourceType: 'lab_report',
            resourceId: lab._id,
            category: 'lab_report',
            filename: `lab-report-${lab._id}.pdf`,
            buffer: buf,
        });

        const signed = await storage.getSignedDownloadUrl(doc.storageKey);
        res.json({ success: true, data: { document: doc, ...signed } });
    } catch (e) { next(e); }
});

// ── Metadata, Download & Delete ──────────────────────────────────

/**
 * @swagger
 * /documents/{id}:
 *   get:
 *     tags: [Documents]
 *     summary: Get document metadata by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Document metadata }
 *       403: { description: Access denied }
 *       404: { description: Document not found }
 */
router.get('/:id', async (req, res, next) => {
    try {
        const d = await service.getOne(req.hospitalId, req.params.id);
        if (!service.canAccess(req.user, d)) {
            return res.status(403).json({
                success: false,
                error: { code: 'FORBIDDEN', message: 'Access denied' },
            });
        }
        res.json({ success: true, data: d });
    } catch (e) { next(e); }
});

/**
 * @swagger
 * /documents/{id}/download:
 *   post:
 *     tags: [Documents]
 *     summary: Generate a time-limited signed download URL for a document
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Signed URL and TTL in seconds }
 *       403: { description: Access denied }
 */
router.post('/:id/download', async (req, res, next) => {
    try {
        const d = await service.getOne(req.hospitalId, req.params.id);
        if (!service.canAccess(req.user, d)) {
            return res.status(403).json({
                success: false,
                error: { code: 'FORBIDDEN', message: 'Access denied' },
            });
        }
        const signed = await service.signDownload(req.hospitalId, d._id);
        audit(req, 'document.download', d._id);
        res.json({ success: true, data: signed });
    } catch (e) { next(e); }
});

/**
 * @swagger
 * /documents/{id}:
 *   delete:
 *     tags: [Documents]
 *     summary: Soft-delete a document record
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Document soft-deleted }
 *       404: { description: Document not found }
 */
router.delete('/:id', async (req, res, next) => {
    try {
        const d = await service.softDelete(req.hospitalId, req.params.id, req.user.id);
        audit(req, 'document.delete', d._id);
        res.json({ success: true, data: d });
    } catch (e) { next(e); }
});

module.exports = router;