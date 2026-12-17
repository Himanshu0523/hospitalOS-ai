// Sends reminders. In production: swap for a real cron that queries the DB every minute.
// For the MVP, we expose scheduleAppointmentReminder() so appointment creation can schedule it.

const { Worker } = require('bullmq');
const redis = require('../config/redis');
const logger = require('../config/logger');
const realtime = require('../shared/services/realtime');
const { reminderQueue } = require('../queues');
const { sendEmail } = require('../config/email');
const emailTemplates = require('../shared/services/email.templates');
const Patient = require('../modules/patients/patient.model');
const User = require('../modules/users/user.model');
const Appointment = require('../modules/appointments/appointment.model');

async function handle(job) {
    const { hospitalId, appointmentId, patientId, appointmentDate } = job.data;
    logger.info({ appointmentId, appointmentDate }, 'processing appointment reminder');

    try {
        // Look up patient + doctor for email context
        const [patient, appt] = await Promise.all([
            Patient.findOne({ _id: patientId, hospitalId }).lean(),
            Appointment.findOne({ _id: appointmentId, hospitalId })
                .populate('doctorId', 'name')
                .lean(),
        ]);
        const doctorName = appt?.doctorId?.name || 'your doctor';

        if (patient?.email) {
            const tpl = emailTemplates.appointmentReminder({
                name: `${patient.firstName || ''} ${patient.lastName || ''}`.trim() || 'Patient',
                doctorName,
                when: new Date(appointmentDate).toLocaleString(),
            });
            await sendEmail({ to: patient.email, subject: tpl.subject, text: tpl.text, html: tpl.html })
                .catch((e) => logger.error({ appointmentId, err: e.message }, 'reminder email failed'));
        }

        realtime.emitToHospital(hospitalId, 'reminder:appointment', {
            appointmentId,
            patientId,
            appointmentDate,
        });
    } catch (e) {
        logger.error({ appointmentId, err: e.message }, 'reminder handle failed');
        throw e;
    }
}

function startReminderWorker() {
    const w = new Worker('reminder', handle, { connection: redis, concurrency: 3 });
    w.on('failed', (job, err) => logger.error({ jobId: job?.id, err: err.message }, 'reminder job failed'));
    w.on('completed', (job) => logger.info({ jobId: job?.id }, 'reminder job completed'));
    return w;
}

// Schedule a reminder ~30 minutes before the appointment
async function scheduleAppointmentReminder({ hospitalId, appointmentId, patientId, appointmentDate }) {
    const when = new Date(appointmentDate).getTime() - 30 * 60 * 1000;
    const delay = Math.max(1000, when - Date.now());
    await reminderQueue.add(
        'appointment_reminder',
        { hospitalId, appointmentId, patientId, appointmentDate },
        { delay }
    );
}

module.exports = { startReminderWorker, scheduleAppointmentReminder };