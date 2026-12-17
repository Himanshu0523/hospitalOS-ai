
const express = require('express');

const controller = require('./medicine.controller');
const interactionService = require('./drugInteraction.service');
const DrugInteraction = require('./drugInteraction.model');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const { createSchema, stockUpdateSchema, listQuerySchema } = require('./medicine.validation');

const router = express.Router();

router.use(authenticate, tenantScope);

router.get('/', authorize(PERMISSIONS.PHARMACY_READ), validateRequest({ query: listQuerySchema }), controller.list);
router.post('/', authorize(PERMISSIONS.PHARMACY_STOCK_MANAGE), validateRequest({ body: createSchema }), controller.create);

// Drug interaction checks & reference management
router.post('/check-interactions', authorize(PERMISSIONS.PHARMACY_READ), async (req, res, next) => {
    try {
        const { medicines } = req.body;
        const hits = await interactionService.checkInteractions(medicines);
        res.json({ success: true, data: { interactions: hits } });
    } catch (e) { next(e); }
});

router.post('/interactions', authorize(PERMISSIONS.PHARMACY_STOCK_MANAGE), async (req, res, next) => {
    try {
        const doc = await DrugInteraction.create(req.body);
        res.status(201).json({ success: true, data: doc });
    } catch (e) { next(e); }
});

router.get('/:id', authorize(PERMISSIONS.PHARMACY_READ), controller.getOne);
router.post('/:id/stock', authorize(PERMISSIONS.PHARMACY_STOCK_MANAGE), validateRequest({ body: stockUpdateSchema }), controller.adjustStock);

module.exports = router;