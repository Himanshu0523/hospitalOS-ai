const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const InsurancePolicy = require('./insurancePolicy.model');
const InsuranceClaim = require('./insuranceClaim.model');
const paService = require('./preAuthorization.service');
const claimStatusAdapter = require('./claimStatus.adapter');
const { NotFoundError, ConflictError } = require('../../shared/errors');

const router = express.Router();
router.use(authenticate, tenantScope);

const policySchema = z.object({
    patientId: z.string(),
    providerName: z.string().min(1).max(120),
    policyNumber: z.string().min(1).max(60),
    policyHolderName: z.string().max(120).optional(),
    coverageType: z.enum(['individual','family','corporate','government']).default('individual'),
    validFrom: z.coerce.date().optional(),
    validTo: z.coerce.date().optional(),
    sumInsured: z.coerce.number().min(0).optional(),
    tpaName: z.string().max(120).optional(),
});

const claimSchema = z.object({
    policyId: z.string(),
    patientId: z.string(),
    invoiceId: z.string().optional(),
    claimAmount: z.coerce.number().positive(),
    notes: z.string().max(500).optional(),
    documentIds: z.array(z.string()).optional(),
});

const claimDecisionSchema = z.object({
    status: z.enum(['under_review','pre_authorized','approved','partially_approved','rejected','settled']),
    approvedAmount: z.coerce.number().min(0).optional(),
    settledAmount: z.coerce.number().min(0).optional(),
    rejectionReason: z.string().max(500).optional(),
});

// Policies
router.get('/policies', authorize(PERMISSIONS.PATIENT_READ), async (req, res, next) => {
    try {
        const q = { hospitalId: req.hospitalId };
        if (req.query.patientId) q.patientId = req.query.patientId;
        const items = await InsurancePolicy.find(q).sort({ createdAt: -1 }).lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

router.post('/policies', authorize(PERMISSIONS.BILLING_CREATE), validateRequest({ body: policySchema }), async (req, res, next) => {
    try { res.status(201).json({ success: true, data: await InsurancePolicy.create({ ...req.body, hospitalId: req.hospitalId }) }); }
    catch (e) { next(e); }
});

// Claims
router.get('/claims', authorize(PERMISSIONS.BILLING_READ), async (req, res, next) => {
    try {
        const { status, page = 1, limit = 20 } = req.query;
        const q = { hospitalId: req.hospitalId };
        if (status) q.status = status;
        const perPage = Math.min(Number(limit), 100);
        const skip = (Number(page) - 1) * perPage;
        const [items, total] = await Promise.all([
            InsuranceClaim.find(q).sort({ createdAt: -1 }).skip(skip).limit(perPage)
                .populate('patientId','firstName lastName mrn').populate('policyId','providerName policyNumber').lean(),
            InsuranceClaim.countDocuments(q),
        ]);
        res.json({ success: true, data: { items, total, page: Number(page), perPage } });
    } catch (e) { next(e); }
});

router.post('/claims', authorize(PERMISSIONS.BILLING_CREATE), validateRequest({ body: claimSchema }), async (req, res, next) => {
    try {
        const policy = await InsurancePolicy.findOne({ _id: req.body.policyId, hospitalId: req.hospitalId });
        if (!policy) throw new NotFoundError('Policy not found');
        const count = await InsuranceClaim.countDocuments({ hospitalId: req.hospitalId });
        const claimNumber = `CLM-${Date.now()}-${String(count + 1).padStart(4,'0')}`;
        const c = await InsuranceClaim.create({ ...req.body, hospitalId: req.hospitalId, claimNumber, status: 'submitted', submittedAt: new Date() });

        if (req.body.documentIds?.length) {
            const Document = require('../documents/document.model');
            await Document.updateMany(
                { _id: { $in: req.body.documentIds }, hospitalId: req.hospitalId },
                { $set: { resourceType: 'insurance_claim', resourceId: c._id, category: 'claim' } }
            );
            c.documents = req.body.documentIds;
            await c.save();
        }

        res.status(201).json({ success: true, data: c });
    } catch (e) { next(e); }
});

router.post('/claims/:id/decide', authorize(PERMISSIONS.BILLING_CREATE), validateRequest({ body: claimDecisionSchema }), async (req, res, next) => {
    try {
        const c = await InsuranceClaim.findOne({ _id: req.params.id, hospitalId: req.hospitalId });
        if (!c) throw new NotFoundError('Claim not found');
        if (['settled','rejected'].includes(c.status)) throw new ConflictError(`Claim already ${c.status}`);
        Object.assign(c, req.body, { decidedAt: new Date() });
        if (c.status === 'settled') c.settlementDate = new Date();
        await c.save();
        res.json({ success: true, data: c });
    } catch (e) { next(e); }
});

router.post('/claims/:id/sync-status', authorize(PERMISSIONS.BILLING_READ), async (req, res, next) => {
    try {
        res.json({ success: true, data: await claimStatusAdapter.syncClaimStatus(req.hospitalId, req.params.id) });
    } catch (e) { next(e); }
});

// Pre-authorizations
router.post('/pre-auth', authorize(PERMISSIONS.BILLING_CREATE), async (req, res, next) => {
    try { res.status(201).json({ success: true, data: await paService.create(req.hospitalId, req.user.id, req.body) }); }
    catch (e) { next(e); }
});

router.post('/pre-auth/:id/submit', authorize(PERMISSIONS.BILLING_CREATE), async (req, res, next) => {
    try { res.json({ success: true, data: await paService.submit(req.hospitalId, req.params.id, req.user.id) }); }
    catch (e) { next(e); }
});

router.post('/pre-auth/:id/decision', authorize(PERMISSIONS.BILLING_CREATE), async (req, res, next) => {
    try { res.json({ success: true, data: await paService.recordDecision(req.hospitalId, req.params.id, req.user.id, req.body) }); }
    catch (e) { next(e); }
});

router.get('/pre-auth', authorize(PERMISSIONS.BILLING_READ), async (req, res, next) => {
    try { res.json({ success: true, data: await paService.list(req.hospitalId, req.query) }); }
    catch (e) { next(e); }
});

module.exports = router;