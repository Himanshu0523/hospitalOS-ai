const express = require('express');

const controller = require('./prescription.controller');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const { createSchema, listQuerySchema } = require('./prescription.validation');


const router = express.Router();
router.use(authenticate, tenantScope);



router.get('/', authorize(PERMISSIONS.PRESCRIPTION_READ), validateRequest({ query: listQuerySchema }), controller.list);
router.post('/', authorize(PERMISSIONS.PRESCRIPTION_CREATE), validateRequest({ body: createSchema }), controller.create);
router.get('/:id', authorize(PERMISSIONS.PRESCRIPTION_READ), controller.getOne);
router.post('/:id/dispense', authorize(PERMISSIONS.PHARMACY_DISPENSE), controller.dispense);

module.exports = router;