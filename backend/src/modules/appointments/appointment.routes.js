const express = require('express');
const controller = require('./appointment.controller');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const { createSchema, cancelSchema, rescheduleSchema, listQuerySchema } = require('./appointment.validation');

const router = express.Router();
router.use(authenticate, tenantScope);

/**
 * @swagger
 * /appointments:
 *   get:
 *     tags: [Appointments]
 *     summary: List appointments
 *     parameters:
 *       - in: query
 *         name: doctorId
 *         schema: { type: string }
 *       - in: query
 *         name: patientId
 *         schema: { type: string }
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [scheduled, completed, cancelled, no_show] }
 *       - in: query
 *         name: from
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: to
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *     responses:
 *       200: { description: Paged list of appointments }
 */
router.get('/', authorize(PERMISSIONS.APPOINTMENT_READ), validateRequest({ query: listQuerySchema }), controller.list);

/**
 * @swagger
 * /appointments:
 *   post:
 *     tags: [Appointments]
 *     summary: Book a new appointment
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [patientId, doctorId, appointmentDate]
 *             properties:
 *               patientId: { type: string }
 *               doctorId: { type: string }
 *               appointmentDate: { type: string, format: date-time }
 *               reason: { type: string }
 *     responses:
 *       201: { description: Appointment booked and reminder scheduled }
 *       409: { description: Slot already booked for this doctor }
 */
router.post('/', authorize(PERMISSIONS.APPOINTMENT_CREATE), validateRequest({ body: createSchema }), controller.create);

/**
 * @swagger
 * /appointments/{id}:
 *   get:
 *     tags: [Appointments]
 *     summary: Get appointment details by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Appointment record }
 *       404: { description: Appointment not found }
 */
router.get('/:id', authorize(PERMISSIONS.APPOINTMENT_READ), controller.getOne);

/**
 * @swagger
 * /appointments/{id}/cancel:
 *   post:
 *     tags: [Appointments]
 *     summary: Cancel a scheduled appointment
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
 *               cancelReason: { type: string }
 *     responses:
 *       200: { description: Appointment cancelled }
 *       409: { description: Appointment already cancelled or completed }
 */
router.post('/:id/cancel', authorize(PERMISSIONS.APPOINTMENT_CANCEL), validateRequest({ body: cancelSchema }), controller.cancel);

/**
 * @swagger
 * /appointments/{id}/reschedule:
 *   post:
 *     tags: [Appointments]
 *     summary: Reschedule an existing appointment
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
 *             required: [appointmentDate]
 *             properties:
 *               appointmentDate: { type: string, format: date-time }
 *     responses:
 *       200: { description: Appointment rescheduled }
 *       409: { description: New slot already booked or appointment cannot be rescheduled }
 */
router.post('/:id/reschedule', authorize(PERMISSIONS.APPOINTMENT_UPDATE), validateRequest({ body: rescheduleSchema }), controller.reschedule);

module.exports = router;