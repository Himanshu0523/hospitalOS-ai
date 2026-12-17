const express = require('express');
const controller = require('./patient.controller');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const { createPatientSchema, updatePatientSchema, listQuerySchema } = require('./patient.validation');
const { requirePatientAccess } = require('../../middleware/patientAccess');



const router = express.Router();
router.use(authenticate, tenantScope);

/**
 * @swagger
 * /patients:
 *   get:
 *     tags: [Patients]
 *     summary: List patients
 *     parameters:
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *     responses:
 *       200: { description: Paged list of patients }
 */
router.get('/', authorize(PERMISSIONS.PATIENT_READ), validateRequest({ query: listQuerySchema }), controller.list);

/**
 * @swagger
 * /patients:
 *   post:
 *     tags: [Patients]
 *     summary: Create a patient
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [firstName, lastName, gender, dateOfBirth]
 *             properties:
 *               firstName: { type: string }
 *               lastName: { type: string }
 *               gender: { type: string, enum: [male, female, other] }
 *               dateOfBirth: { type: string, format: date }
 *               phone: { type: string }
 *               email: { type: string, format: email }
 *     responses:
 *       201: { description: Patient created }
 */
router.post('/', authorize(PERMISSIONS.PATIENT_CREATE), validateRequest({ body: createPatientSchema }), controller.create);

/**
 * @swagger
 * /patients/{id}:
 *   get:
 *     tags: [Patients]
 *     summary: Get a single patient by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Patient record }
 *       404: { description: Patient not found }
 */
router.get('/:id', requirePatientAccess({ allow: [PERMISSIONS.PATIENT_READ] }), controller.getOne);


/**
 * @swagger
 * /patients/{id}:
 *   patch:
 *     tags: [Patients]
 *     summary: Update patient details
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
 *             properties:
 *               firstName: { type: string }
 *               lastName: { type: string }
 *               gender: { type: string, enum: [male, female, other] }
 *               dateOfBirth: { type: string, format: date }
 *               phone: { type: string }
 *               email: { type: string, format: email }
 *               address: { type: string }
 *               bloodGroup: { type: string }
 *     responses:
 *       200: { description: Updated patient record }
 *       404: { description: Patient not found }
 */
router.patch('/:id', authorize(PERMISSIONS.PATIENT_UPDATE), validateRequest({ body: updatePatientSchema }), controller.update);

/**
 * @swagger
 * /patients/{id}:
 *   delete:
 *     tags: [Patients]
 *     summary: Soft-delete a patient record
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Patient deleted }
 *       404: { description: Patient not found }
 */
router.delete('/:id', authorize(PERMISSIONS.PATIENT_DELETE), controller.remove);

module.exports = router;