// Processes all notification jobs: persists in-app notifications, tracks delivery, and emits realtime events.

const { Worker } = require('bullmq');
const redis = require('../config/redis');
const logger = require('../config/logger');
const realtime = require('../shared/services/realtime');
const notificationService = require('../modules/notifications/notification.service');
const prefService = require('../modules/notifications/notificationPreference.service');
const { sendEmail } = require('../config/email');
const { sendSms } = require('../config/sms');
const emailTemplates = require('../shared/services/email.templates');
const Patient = require('../modules/patients/patient.model');
const User = require('../modules/users/user.model');

const TITLES = {
    'appointment.created': 'New appointment booked',
    'appointment.cancelled': 'Appointment cancelled',
    'prescription.dispensed': 'Prescription dispensed',
    'lab_order.verified': 'Lab result verified',
    'invoice.created': 'Invoice created',
    'medicine.low_stock': 'Medicine low stock',
    'admission.created': 'Patient admitted',
    'admission.discharged': 'Patient discharged',
    'nursing.vital_alert': 'Critical vital signs',
    'radiology.verified': 'Radiology report verified',
    'inventory.low_stock': 'Inventory low stock',
    'insurance.claim_submitted': 'Insurance claim submitted',
    'emergency.case_opened': 'Emergency case opened',
    'ai.proposal_pending': 'AI proposal awaiting approval',
};

async function handle(job) {
    const { name, data } = job;
    logger.info({ job: name, data: Object.keys(data || {}) }, 'notification job');

    let n = null;
    try {
        // 1. Check recipient preferences when recipientId is set (hospital-wide broadcasts default to true)
        const pref = data.recipientId
            ? await prefService.getOrDefault(data.hospitalId, data.recipientId)
            : null;

        const inAppOk = pref ? prefService.shouldSend(pref, name, 'inApp') : true;

        if (inAppOk) {
            n = await notificationService.create({
                hospitalId: data.hospitalId,
                recipientId: data.recipientId,
                type: name,
                title: TITLES[name] || name,
                body: typeof data === 'object' && data !== null
                    ? Object.entries(data).slice(0, 3).map(([k, v]) => `${k}: ${v}`).join(', ')
                    : '',
                data,
                priority: name === 'nursing.vital_alert' ? 'urgent' : 'normal',
                channel: 'in_app',
            });
        }

        // 2. Optional outbound email/SMS for user-facing events
        await Promise.all([
            maybeSendEmail(name, data),
            maybeSendSms(name, data),
        ]);

        // 3. Mark delivered if an in-app record was created
        if (n) {
            await n.updateOne({
                deliveryStatus: 'sent',
                deliveryAttempts: (n.deliveryAttempts || 0) + 1,
                sentAt: new Date(),
            });
        }

        // 4. Legacy realtime channel
        realtime.emitToHospital(data.hospitalId, `notify:${name}`, data);

        return { ok: true, notificationId: n ? n._id.toString() : null };
    } catch (e) {
        logger.error({ err: e.message, job: name }, 'notification failed');
        if (n) {
            await n.updateOne({
                deliveryStatus: 'failed',
                deliveryError: e.message,
                $inc: { deliveryAttempts: 1 },
            }).catch(() => {});
        }
        throw e; // BullMQ will retry per attempts/backoff
    }
}

async function maybeSendEmail(eventName, data) {
    try {
        if (eventName === 'lab_order.verified') {
            const p = await Patient.findOne({ _id: data.patientId, hospitalId: data.hospitalId }).lean();
            if (p?.email) {
                const tpl = emailTemplates.labResultReady({
                    name: `${p.firstName || ''} ${p.lastName || ''}`.trim() || 'Patient',
                    testNames: data.testNames || ['Lab test'],
                });
                await sendEmail({ to: p.email, subject: tpl.subject, text: tpl.text, html: tpl.html });
            }
        } else if (eventName === 'invoice.created') {
            const p = await Patient.findOne({ _id: data.patientId, hospitalId: data.hospitalId }).lean();
            if (p?.email) {
                const tpl = emailTemplates.invoiceIssued({
                    name: `${p.firstName || ''} ${p.lastName || ''}`.trim() || 'Patient',
                    invoiceNumber: data.invoiceNumber || data.invoiceId?.slice(-6),
                    total: data.total,
                });
                await sendEmail({ to: p.email, subject: tpl.subject, text: tpl.text, html: tpl.html });
            }
        }
    } catch (e) {
        logger.error({ err: e.message, job: eventName }, 'notification email send failed');
        // Do not throw — email failure shouldn't retry the whole job
    }
}

async function maybeSendSms(eventName, data) {
    // Extend similarly: lookup phone → sendSms(...)
    return;
}

function startNotificationWorker() {
    const w = new Worker('notification', handle, { connection: redis, concurrency: 5 });
    w.on('failed', (job, err) => logger.error({ jobId: job?.id, job: job?.name, err: err.message }, 'notification job failed'));
    w.on('completed', (job) => logger.info({ jobId: job?.id, job: job?.name }, 'notification job completed'));
    return w;
}

module.exports = { startNotificationWorker };