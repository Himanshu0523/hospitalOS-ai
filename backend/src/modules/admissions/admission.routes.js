const express = require('express');
const controller = require('./admission.controller');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const { createSchema, dischargeSchema, listQuerySchema } = require('./admission.validation');

const router = express.Router();
router.use(authenticate, tenantScope);

router.get('/', authorize(PERMISSIONS.ADMISSION_READ), validateRequest({ query: listQuerySchema }), controller.list);
router.post('/', authorize(PERMISSIONS.ADMISSION_CREATE), validateRequest({ body: createSchema }), controller.create);
router.get('/:id', authorize(PERMISSIONS.ADMISSION_READ), controller.getOne);
router.post('/:id/discharge', authorize(PERMISSIONS.ADMISSION_DISCHARGE), validateRequest({ body: dischargeSchema }), controller.discharge);

module.exports = router;