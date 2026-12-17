const express = require('express');
const controller = require('./labOrder.controller');
const LabReference = require('./labReference.model');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const { createSchema, collectSampleSchema, enterResultsSchema, listQuerySchema } = require('./labOrder.validation');

const router = express.Router();
router.use(authenticate, tenantScope);

/**
 * @swagger
 * /lab-orders:
 *   get:
 *     tags: [Laboratory]
 *     summary: List lab orders for the current hospital
 *     parameters:
 *       - in: query
 *         name: patientId
 *         schema: { type: string }
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [ordered, sample_collected, in_progress, completed, verified, cancelled] }
 *       - in: query
 *         name: priority
 *         schema: { type: string, enum: [routine, urgent, stat] }
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *     responses:
 *       200: { description: Paged list of lab orders }
 */
router.get('/', authorize(PERMISSIONS.LAB_ORDER_READ), validateRequest({ query: listQuerySchema }), controller.list);

/**
 * @swagger
 * /lab-orders:
 *   post:
 *     tags: [Laboratory]
 *     summary: Create a new laboratory order
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [patientId, tests]
 *             properties:
 *               patientId: { type: string }
 *               tests:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [code, name]
 *                   properties:
 *                     code: { type: string, example: CBC }
 *                     name: { type: string, example: Complete Blood Count }
 *               priority: { type: string, enum: [routine, urgent, stat], default: routine }
 *               notes: { type: string }
 *     responses:
 *       201: { description: Lab order created }
 */
router.post('/', authorize(PERMISSIONS.LAB_ORDER_CREATE), validateRequest({ body: createSchema }), controller.create);

/**
 * @swagger
 * /lab-orders/references:
 *   post:
 *     tags: [Laboratory]
 *     summary: Create a lab test reference range
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code, name]
 *             properties:
 *               code: { type: string, example: HGB }
 *               name: { type: string, example: Hemoglobin }
 *               unit: { type: string, example: g/dL }
 *               sex: { type: string, enum: [male, female, any], default: any }
 *               ageMinYears: { type: number, example: 18 }
 *               ageMaxYears: { type: number, example: 120 }
 *               low: { type: number, example: 13.5 }
 *               high: { type: number, example: 17.5 }
 *               criticalLow: { type: number, example: 7 }
 *               criticalHigh: { type: number, example: 20 }
 *     responses:
 *       201: { description: Reference range created }
 */
router.post('/references', authorize(PERMISSIONS.LAB_RESULT_VERIFY), async (req, res, next) => {
    try {
        res.status(201).json({ success: true, data: await LabReference.create(req.body) });
    } catch (e) { next(e); }
});

/**
 * @swagger
 * /lab-orders/references:
 *   get:
 *     tags: [Laboratory]
 *     summary: List lab test reference ranges
 *     parameters:
 *       - in: query
 *         name: code
 *         schema: { type: string, example: HGB }
 *     responses:
 *       200: { description: List of lab reference ranges }
 */
router.get('/references', authorize(PERMISSIONS.LAB_ORDER_READ), async (req, res, next) => {
    try {
        const q = {};
        if (req.query.code) q.code = req.query.code.toUpperCase();
        const items = await LabReference.find(q).lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

/**
 * @swagger
 * /lab-orders/{id}:
 *   get:
 *     tags: [Laboratory]
 *     summary: Get a single lab order by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Lab order details and test results }
 *       404: { description: Lab order not found }
 */
router.get('/:id', authorize(PERMISSIONS.LAB_ORDER_READ), controller.getOne);

/**
 * @swagger
 * /lab-orders/{id}/collect:
 *   post:
 *     tags: [Laboratory]
 *     summary: Mark lab sample as collected
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               sampleType: { type: string }
 *               notes: { type: string }
 *     responses:
 *       200: { description: Sample collected }
 */
router.post('/:id/collect', authorize(PERMISSIONS.LAB_RESULT_CREATE), validateRequest({ body: collectSampleSchema }), controller.collectSample);

/**
 * @swagger
 * /lab-orders/{id}/results:
 *   post:
 *     tags: [Laboratory]
 *     summary: Enter laboratory test results
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [results]
 *             properties:
 *               results:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [code, value]
 *                   properties:
 *                     code: { type: string, example: CBC }
 *                     value: { type: string, example: "14.2" }
 *                     unit: { type: string, example: g/dL }
 *                     referenceRange: { type: string, example: 13-17 }
 *                     flag: { type: string, enum: [normal, low, high, critical] }
 *     responses:
 *       200: { description: Lab results recorded }
 */
router.post('/:id/results', authorize(PERMISSIONS.LAB_RESULT_CREATE), validateRequest({ body: enterResultsSchema }), controller.enterResults);

/**
 * @swagger
 * /lab-orders/{id}/verify:
 *   post:
 *     tags: [Laboratory]
 *     summary: Verify lab results and trigger patient notification
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Lab order verified and lab_order.verified event published }
 */
router.post('/:id/verify', authorize(PERMISSIONS.LAB_RESULT_VERIFY), controller.verify);

module.exports = router;