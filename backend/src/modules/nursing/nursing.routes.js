const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const Vital = require('./vital.model');
const NursingNote = require('./nursingNote.model');
const realtime = require('../../shared/services/realtime');
const publisher = require('../../events/publisher');

const router = express.Router();

router.use(authenticate, tenantScope);

const vitalSchema = z.object({
    patientId: z.string(),
    admissionId: z.string().optional(),
    temperature: z.coerce.number().optional(),
    pulse: z.coerce.number().optional(),
    systolic: z.coerce.number().optional(),
    diastolic: z.coerce.number().optional(),
    spo2: z.coerce.number().optional(),
    respiratoryRate: z.coerce.number().optional(),
    bloodSugar: z.coerce.number().optional(),
    painScore: z.coerce.number().min(0).max(10).optional(),
    notes: z.string().max(500).optional(),
});

const noteSchema = z.object({
    patientId: z.string(),
    admissionId: z.string().optional(),
    noteType: z.enum(['observation', 'care_plan', 'handover', 'medication', 'escalation']).default('observation'),
    content: z.string().min(1).max(3000),
    severity: z.enum(['info', 'warning', 'urgent']).default('info'),
});

// Auto-flag critical vitals (simple rule — real hospital logic would be more nuanced)
function assessVitals(v) {
    const alerts = [];
    if (v.spo2 != null && v.spo2 < 92) alerts.push('low_spo2');
    if (v.systolic != null && (v.systolic < 90 || v.systolic > 180)) alerts.push('abnormal_bp');
    if (v.temperature != null && (v.temperature < 35 || v.temperature > 39.5)) alerts.push('abnormal_temp');
    if (v.pulse != null && (v.pulse < 50 || v.pulse > 130)) alerts.push('abnormal_pulse');
    if (v.painScore != null && v.painScore >= 8) alerts.push('severe_pain');
    if (alerts.length === 0) return 'normal';
    if (alerts.includes('low_spo2') || (v.systolic && v.systolic < 80)) return 'critical';
    return 'attention';
}

router.post('/vitals', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), validateRequest({ body: vitalSchema }), async (req, res, next) => {
    try {
        const alert = assessVitals(req.body);
        const v = await Vital.create({ ...req.body, hospitalId: req.hospitalId, recordedBy: req.user.id, alert });
        if (alert !== 'normal') {
            await publisher.publish(req.hospitalId, 'nursing.vital_alert', {
                hospitalId: req.hospitalId.toString(),
                vitalId: v._id.toString(),
                patientId: v.patientId.toString(),
                alert,
                recordedAt: v.recordedAt,
            }).catch((e) => console.error('[publish] nursing.vital_alert', e.message));

            realtime.emitToHospital(req.hospitalId, 'nursing:vital_alert', {
                id: v._id,
                patientId: v.patientId,
                alert,
                recordedAt: v.recordedAt,
            });
        }
        res.status(201).json({ success: true, data: v });
    } catch (e) { next(e); }
});

router.get('/vitals/:patientId', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try {
        const items = await Vital.find({ hospitalId: req.hospitalId, patientId: req.params.patientId })
            .sort({ recordedAt: -1 }).limit(100).lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

router.post('/notes', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), validateRequest({ body: noteSchema }), async (req, res, next) => {
    try {
        const n = await NursingNote.create({ ...req.body, hospitalId: req.hospitalId, nurseId: req.user.id });
        res.status(201).json({ success: true, data: n });
    } catch (e) { next(e); }
});

router.get('/notes/:patientId', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try {
        const items = await NursingNote.find({ hospitalId: req.hospitalId, patientId: req.params.patientId })
            .sort({ createdAt: -1 }).limit(100).lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

module.exports = router;