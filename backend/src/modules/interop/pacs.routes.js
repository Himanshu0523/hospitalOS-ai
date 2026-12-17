const express = require('express');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const PERMISSIONS = require('../../shared/constants/permissions');
const RadiologyOrder = require('../radiology/radiologyOrder.model');
const { NotFoundError } = require('../../shared/errors');

const router = express.Router();
router.use(authenticate, tenantScope);

// Attach DICOM/PACS reference to an existing radiology order
router.post('/radiology/:id/pacs', authorize(PERMISSIONS.MEDICAL_RECORD_UPDATE), async (req, res, next) => {
    try {
        const { dicomStudyInstanceUID, pacUrl, pacAccessionNumber } = req.body;
        const order = await RadiologyOrder.findOneAndUpdate(
            { _id: req.params.id, hospitalId: req.hospitalId },
            { dicomStudyInstanceUID, pacUrl, pacAccessionNumber },
            { new: true }
        );
        if (!order) throw new NotFoundError('Radiology order not found');
        res.json({ success: true, data: order });
    } catch (e) { next(e); }
});

// Get PACS reference for an order
router.get('/radiology/:id/pacs', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try {
        const order = await RadiologyOrder.findOne({ _id: req.params.id, hospitalId: req.hospitalId }).lean();
        if (!order) throw new NotFoundError('Order not found');
        res.json({
            success: true,
            data: {
                dicomStudyInstanceUID: order.dicomStudyInstanceUID || null,
                pacUrl: order.pacUrl || null,
                pacAccessionNumber: order.pacAccessionNumber || null,
                pacConfigured: Boolean(process.env.PACS_BASE_URL),
            },
        });
    } catch (e) { next(e); }
});

module.exports = router;