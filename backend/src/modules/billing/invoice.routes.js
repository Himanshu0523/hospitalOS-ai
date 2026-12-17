const express = require('express');

const controller = require('./invoice.controller');
const gatewayService = require('./paymentGateway.service');
const reconService = require('./reconciliation.service');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const { createSchema, paymentSchema, refundSchema, listQuerySchema } = require('./invoice.validation');

const router = express.Router();
router.use(authenticate, tenantScope);

/**
 * @swagger
 * /invoices:
 *   get:
 *     tags: [Billing]
 *     summary: List invoices for the current hospital
 *     parameters:
 *       - in: query
 *         name: patientId
 *         schema: { type: string }
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [draft, issued, partially_paid, paid, void, refunded] }
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *     responses:
 *       200: { description: Paged list of invoices }
 */
router.get('/', authorize(PERMISSIONS.BILLING_READ), validateRequest({ query: listQuerySchema }), controller.list);

/**
 * @swagger
 * /invoices:
 *   post:
 *     tags: [Billing]
 *     summary: Create an invoice and emit invoice.created notification
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [patientId, items]
 *             properties:
 *               patientId: { type: string }
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [description, quantity, unitPrice]
 *                   properties:
 *                     description: { type: string }
 *                     category: { type: string, example: consultation }
 *                     quantity: { type: number, example: 1 }
 *                     unitPrice: { type: number, example: 500 }
 *               tax: { type: number, example: 50 }
 *               discount: { type: number, example: 0 }
 *     responses:
 *       201: { description: Invoice created }
 */
router.post('/', authorize(PERMISSIONS.BILLING_CREATE), validateRequest({ body: createSchema }), controller.create);

/**
 * @swagger
 * /invoices/gateway/orders:
 *   post:
 *     tags: [Billing]
 *     summary: Create a Razorpay payment gateway order for an invoice
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [invoiceId]
 *             properties:
 *               invoiceId: { type: string }
 *               amount: { type: number, description: Optional partial amount in INR }
 *               currency: { type: string, default: INR }
 *     responses:
 *       201: { description: Gateway order created }
 */
router.post('/gateway/orders', authorize(PERMISSIONS.BILLING_CREATE), async (req, res, next) => {
  try {
    const data = await gatewayService.createOrder(req.hospitalId, req.body);
    res.status(201).json({ success: true, data });
  } catch (e) { next(e); }
});

/**
 * @swagger
 * /invoices/gateway/verify:
 *   post:
 *     tags: [Billing]
 *     summary: Verify Razorpay payment signature and capture payment against invoice
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [orderId, paymentId, signature]
 *             properties:
 *               orderId: { type: string }
 *               paymentId: { type: string }
 *               signature: { type: string }
 *               invoiceId: { type: string }
 *     responses:
 *       200: { description: Payment verified and recorded }
 */
router.post('/gateway/verify', authorize(PERMISSIONS.BILLING_CREATE), async (req, res, next) => {
  try {
    const data = await gatewayService.verifyAndCapture(req.hospitalId, req.body);
    res.json({ success: true, data });
  } catch (e) { next(e); }
});

/**
 * @swagger
 * /invoices/reconciliation/run:
 *   post:
 *     tags: [Billing]
 *     summary: Run payment gateway reconciliation against internal invoice payments
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               from: { type: string, format: date-time }
 *               to: { type: string, format: date-time }
 *     responses:
 *       201: { description: Reconciliation run completed }
 */
router.post('/reconciliation/run', authorize(PERMISSIONS.BILLING_READ), async (req, res, next) => {
  try {
    const run = await reconService.run(req.hospitalId, req.body);
    res.status(201).json({ success: true, data: run });
  } catch (e) { next(e); }
});

/**
 * @swagger
 * /invoices/reconciliation/runs:
 *   get:
 *     tags: [Billing]
 *     summary: List past payment reconciliation runs
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *     responses:
 *       200: { description: Paged list of reconciliation runs }
 */
router.get('/reconciliation/runs', authorize(PERMISSIONS.BILLING_READ), async (req, res, next) => {
  try {
    res.json({ success: true, data: await reconService.listRuns(req.hospitalId, req.query) });
  } catch (e) { next(e); }
});

/**
 * @swagger
 * /invoices/{id}:
 *   get:
 *     tags: [Billing]
 *     summary: Get invoice details by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Invoice record }
 *       404: { description: Invoice not found }
 */
router.get('/:id', authorize(PERMISSIONS.BILLING_READ), controller.getOne);

/**
 * @swagger
 * /invoices/{id}/payments:
 *   post:
 *     tags: [Billing]
 *     summary: Record a payment against an invoice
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
 *             required: [amount, method]
 *             properties:
 *               amount: { type: number, example: 550 }
 *               method: { type: string, enum: [cash, card, upi, bank_transfer, insurance, razorpay] }
 *               reference: { type: string }
 *     responses:
 *       200: { description: Payment recorded and invoice balance updated }
 */
router.post('/:id/payments', authorize(PERMISSIONS.BILLING_CREATE), validateRequest({ body: paymentSchema }), controller.addPayment);

/**
 * @swagger
 * /invoices/{id}/refunds:
 *   post:
 *     tags: [Billing]
 *     summary: Issue a refund (or create an approval request if above threshold)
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
 *             required: [amount, reason]
 *             properties:
 *               amount: { type: number }
 *               reason: { type: string }
 *               viaGateway: { type: boolean, default: false }
 *     responses:
 *       200: { description: Refund processed }
 *       202: { description: Refund queued for supervisor approval }
 */
router.post('/:id/refunds', authorize(PERMISSIONS.BILLING_REFUND), validateRequest({ body: refundSchema }), controller.refund);

module.exports = router;