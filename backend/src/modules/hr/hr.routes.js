// src/modules/hr/hr.routes.js
const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const Employee = require('./employee.model');
const Attendance = require('./attendance.model');
const Leave = require('./leave.model');
const { NotFoundError, ConflictError } = require('../../shared/errors');

const router = express.Router();
router.use(authenticate, tenantScope);

const employeeSchema = z.object({
    userId: z.string().optional(),
    employeeNumber: z.string().min(1).max(30),
    name: z.string().min(1).max(100),
    email: z.string().email().optional(),
    phone: z.string().max(20).optional(),
    designation: z.string().max(80).optional(),
    departmentId: z.string().optional(),
    joinDate: z.coerce.date().optional(),
    employmentType: z.enum(['full_time','part_time','contract','intern']).default('full_time'),
    salary: z.coerce.number().min(0).optional(),
});

const attendanceSchema = z.object({
    employeeId: z.string(),
    date: z.coerce.date(),
    status: z.enum(['present','absent','leave','half_day','late']).default('present'),
    shift: z.enum(['morning','evening','night','general']).default('general'),
    checkIn: z.coerce.date().optional(),
    checkOut: z.coerce.date().optional(),
    notes: z.string().max(300).optional(),
});

const leaveSchema = z.object({
    employeeId: z.string(),
    leaveType: z.enum(['casual','sick','earned','unpaid','maternity','paternity']).default('casual'),
    fromDate: z.coerce.date(),
    toDate: z.coerce.date(),
    reason: z.string().max(500).optional(),
});

// Employees
router.get('/employees', authorize(PERMISSIONS.STAFF_READ), async (req, res, next) => {
    try {
        const items = await Employee.find({ hospitalId: req.hospitalId }).sort({ name: 1 }).lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

router.post('/employees', authorize(PERMISSIONS.STAFF_MANAGE), validateRequest({ body: employeeSchema }), async (req, res, next) => {
    try { res.status(201).json({ success: true, data: await Employee.create({ ...req.body, hospitalId: req.hospitalId }) }); }
    catch (e) { next(e); }
});

// Attendance
router.post('/attendance', authorize(PERMISSIONS.STAFF_MANAGE), validateRequest({ body: attendanceSchema }), async (req, res, next) => {
    try {
        const a = await Attendance.findOneAndUpdate(
        { hospitalId: req.hospitalId, employeeId: req.body.employeeId, date: new Date(req.body.date).setHours(0,0,0,0) },
        { ...req.body, hospitalId: req.hospitalId },
        { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        res.status(201).json({ success: true, data: a });
    } catch (e) { next(e); }
});

router.get('/attendance', authorize(PERMISSIONS.STAFF_READ), async (req, res, next) => {
    try {
        const { employeeId, from, to } = req.query;
        const q = { hospitalId: req.hospitalId };
        if (employeeId) q.employeeId = employeeId;
        if (from || to) {
        q.date = {};
        if (from) q.date.$gte = new Date(from);
        if (to) q.date.$lte = new Date(to);
        }
        const items = await Attendance.find(q).sort({ date: -1 }).limit(200).lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

// Leaves
router.post('/leaves', authorize(PERMISSIONS.STAFF_MANAGE), validateRequest({ body: leaveSchema }), async (req, res, next) => {
    try {
        const days = Math.max(1, Math.ceil((new Date(req.body.toDate) - new Date(req.body.fromDate)) / (1000 * 60 * 60 * 24)) + 1);
        const l = await Leave.create({ ...req.body, hospitalId: req.hospitalId, days });
        res.status(201).json({ success: true, data: l });
    } catch (e) { next(e); }
});

router.get('/leaves', authorize(PERMISSIONS.STAFF_READ), async (req, res, next) => {
    try {
        const { status } = req.query;
        const q = { hospitalId: req.hospitalId };
        if (status) q.status = status;
        const items = await Leave.find(q).sort({ createdAt: -1 }).limit(100).lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

router.post('/leaves/:id/decide', authorize(PERMISSIONS.STAFF_MANAGE), async (req, res, next) => {
    try {
        const { approve, note } = req.body;
        const l = await Leave.findOne({ _id: req.params.id, hospitalId: req.hospitalId });
        if (!l) throw new NotFoundError('Leave not found');
        if (l.status !== 'pending') throw new ConflictError(`Leave is ${l.status}`);
        l.status = approve ? 'approved' : 'rejected';
        l.decidedBy = req.user.id;
        l.decidedAt = new Date();
        l.decisionNote = note;
        await l.save();
        res.json({ success: true, data: l });
    } catch (e) { next(e); }
});

module.exports = router;