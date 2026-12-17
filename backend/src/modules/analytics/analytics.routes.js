const express = require('express');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const PERMISSIONS = require('../../shared/constants/permissions');

const Appointment = require('../appointments/appointment.model');
const Patient = require('../patients/patient.model');
const Invoice = require('../billing/invoice.model');
const Bed = require('../beds/bed.model');
const LabOrder = require('../laboratory/labOrder.model');

const router = express.Router();
router.use(authenticate, tenantScope);

/**
 * @swagger
 * /analytics/overview:
 *   get:
 *     tags: [Analytics]
 *     summary: Get hospital-wide operational KPIs (patients, appointments, bed occupancy, monthly revenue, pending labs)
 *     responses:
 *       200:
 *         description: Hospital KPI overview metrics
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     patients:
 *                       type: object
 *                       properties:
 *                         total: { type: integer, example: 142 }
 *                     appointments:
 *                       type: object
 *                       properties:
 *                         today: { type: integer, example: 18 }
 *                         thisMonth: { type: integer, example: 310 }
 *                     beds:
 *                       type: object
 *                       properties:
 *                         total: { type: integer, example: 60 }
 *                         occupied: { type: integer, example: 42 }
 *                         occupancyPct: { type: integer, example: 70 }
 *                     revenue:
 *                       type: object
 *                       properties:
 *                         thisMonth: { type: number, example: 485000 }
 *                     laboratory:
 *                       type: object
 *                       properties:
 *                         pending: { type: integer, example: 9 }
 *       401: { description: Unauthorized }
 *       403: { description: Forbidden — missing overview or billing read permission }
 */
router.get('/overview', authorize(PERMISSIONS.ADMIN_OVERVIEW || PERMISSIONS.BILLING_READ), async (req, res, next) => {
    try {
        const hospitalId = req.hospitalId;
        const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
        const startOfMonth = new Date(); startOfMonth.setDate(1); startOfMonth.setHours(0, 0, 0, 0);

        const [
            totalPatients, todayAppointments, monthAppointments,
            bedsTotal, bedsOccupied,
            monthRevenueAgg, labPending,
        ] = await Promise.all([
            Patient.countDocuments({ hospitalId, status: 'active' }),
            Appointment.countDocuments({ hospitalId, appointmentDate: { $gte: startOfDay }, status: { $in: ['scheduled', 'checked_in'] } }),
            Appointment.countDocuments({ hospitalId, appointmentDate: { $gte: startOfMonth } }),
            Bed.countDocuments({ hospitalId }),
            Bed.countDocuments({ hospitalId, status: 'occupied' }),
            Invoice.aggregate([
                { $match: { hospitalId, status: { $in: ['paid', 'partially_paid'] }, createdAt: { $gte: startOfMonth } } },
                { $group: { _id: null, total: { $sum: '$amountPaid' } } },
            ]),
            LabOrder.countDocuments({ hospitalId, status: { $in: ['ordered', 'sample_collected', 'processing', 'result_ready'] } }),
        ]);

        res.json({
            success: true,
            data: {
                patients: { total: totalPatients },
                appointments: { today: todayAppointments, thisMonth: monthAppointments },
                beds: { total: bedsTotal, occupied: bedsOccupied, occupancyPct: bedsTotal ? Math.round((bedsOccupied / bedsTotal) * 100) : 0 },
                revenue: { thisMonth: monthRevenueAgg[0]?.total || 0 },
                laboratory: { pending: labPending },
            },
        });
    } catch (e) { next(e); }
});

module.exports = router;