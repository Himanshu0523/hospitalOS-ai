require('dotenv').config();

if (process.env.SENTRY_DSN) {
    const Sentry = require('@sentry/node');
    Sentry.init({
        dsn: process.env.SENTRY_DSN,
        environment: process.env.NODE_ENV || 'development',
    });
    console.log('[Sentry] initialised');
}

const createApp = require('./app');

const config = require('./config/env');
const logger = require('./config/logger');
const { connectDB, disconnectDB } = require('./config/db');

const { initSocket } = require('./sockets/socketServer');
const realtime = require('./shared/services/realtime');

const { startNotificationWorker } = require('./workers/notification.worker');
const { startReminderWorker } = require('./workers/reminder.worker');
const { startOutboxDrainer } = require('./workers/outbox.worker');
const { startApprovalSweeper } = require('./modules/approvals/approvalSweeper.worker');

const storage = require('./config/storage');

const { detect } = require('./config/transactionSupport');

const retentionService = require('./modules/compliance/retention.service');

// Register Phase 6 security models so Mongoose builds their indexes on startup
require('./modules/security/breakGlass.model');
require('./modules/security/consent.model');
require('./modules/security/securityEvent.model');

// Register Phase 8 clinical models so Mongoose builds their indexes on startup
require('./modules/bloodbank/bloodUnit.model');
require('./modules/bloodbank/bloodDonor.model');

require('./modules/ambulance/ambulance.model');
require('./modules/ambulance/ambulanceTrip.model');

require('./modules/kitchen/dietOrder.model');
require('./modules/physiotherapy/physiotherapySession.model');
require('./modules/nursing/medicationAdministration.model');
require('./modules/medical-records/documentTemplate.model');
require('./modules/pharmacy/drugInteraction.model');
require('./modules/laboratory/labReference.model');

require('./modules/compliance/retentionPolicy.model');
require('./modules/compliance/erasureRequest.model');

require('./modules/ai/agentRun.model');
require('./modules/ai/conversation.model');
require('./modules/ai/conversationMessage.model');
require('./modules/ai/agentMemory.model');
require('./modules/ai/aiUsageLog.model');
require('./modules/ai/promptVersion.model');
require('./modules/ai/aiEvaluation.model');
require('./modules/ai/agentFeedback.model');
require('./modules/ai/alertRule.model');

// Register automation / workflow engine models
require('./modules/automation/workflow.model');
require('./modules/automation/workflowVersion.model');
require('./modules/automation/workflowExecution.model');
require('./modules/automation/workflowNodeExecution.model');
require('./modules/automation/workflowTrigger.model');
require('./modules/automation/agentRegistry.model');
require('./modules/automation/agentTool.model');
require('./modules/automation/toolCallLog.model');

async function start() {
    await connectDB();
    await detect();
    await storage.ensureBucket().catch((e) => {
        logger.error({ err: e.message }, 'storage bucket check failed');
    });

    const app = createApp();
    const server = app.listen(config.port, () => {
        console.log(`
  =============================================================
    HospitalOS Backend Running in ${config.env} mode on port ${config.port}
  =============================================================
        `);
    });

    const io = initSocket(server);
    realtime.bind(io);

    const notificationWorker = startNotificationWorker();
    const reminderWorker = startReminderWorker();
    const stopOutbox = startOutboxDrainer({ intervalMs: 5000 });

    // Phase 2: Scheduled workflow trigger worker
    const { startScheduledWorker } = require('./modules/automation/triggers/scheduledTrigger.worker');
    const scheduledService = require('./modules/automation/triggers/scheduledTrigger.service');

    const scheduledWorker = startScheduledWorker();
    await scheduledService.scheduleAllActive();
    console.log('[workers] scheduled trigger worker started');

    // Phase 3: Delay worker for pause-and-resume workflows
    const { startDelayWorker } = require('./modules/automation/triggers/delay.worker');
    const delayWorker = startDelayWorker();
    console.log('[workers] delay worker started');

    // Phase 6: Approval escalation & expiry sweeper
    const stopApprovalSweeper = startApprovalSweeper({ intervalMs: 60000 });
    console.log('[workers] approval sweeper started');

    // Phase 7: Memory & expired conversation message purge worker
    const { startMemoryPurgeWorker } = require('./modules/ai/memoryPurge.worker');
    const stopMemoryPurge = startMemoryPurgeWorker({ intervalMs: 60 * 60 * 1000 });
    console.log('[workers] memory purge worker started');

    // Phase 9: AI monitoring & alert rule worker
    const { startAlertWorker } = require('./modules/ai/alert.worker');
    const stopAlertWorker = startAlertWorker({ intervalMs: 5 * 60 * 1000 });
    console.log('[workers] alert worker started');

    // Schedule daily data retention enforcement (24h)
    const retentionInterval = setInterval(async () => {
        try {
            const Hospital = require('./modules/hospitals/hospital.model');
            const hospitals = await Hospital.find({ status: 'active' }).lean();
            for (const h of hospitals) {
                await retentionService.enforce(h._id);
            }
            logger.info('[retention] daily enforcement complete');
        } catch (e) {
            logger.error({ err: e.message }, '[retention] failed');
        }
    }, 24 * 60 * 60 * 1000).unref();

    logger.info('workers started (notification, reminder, outbox drainer, scheduled trigger, delay, approval sweeper, memory purge, alert, retention)');

    const shutdown = async (signal) => {
        logger.info({ signal }, 'shutting down server');
        stopOutbox();
        stopApprovalSweeper?.();
        stopMemoryPurge?.();
        stopAlertWorker?.();
        clearInterval(retentionInterval);
        await Promise.allSettled([
            notificationWorker.close(),
            reminderWorker.close(),
            scheduledWorker.close(),
            delayWorker.close(),
        ]);
        io.close();
        server.close(async () => {
            await disconnectDB();
            process.exit(0);
        });
        setTimeout(() => process.exit(1), 10000).unref();
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('unhandledRejection', (r) => {
        logger.error(
            { err: r instanceof Error ? { message: r.message, stack: r.stack } : r },
            'unhandled promise rejection'
        );
    });
    process.on('uncaughtException', (e) => {
        logger.fatal({ err: { message: e.message, stack: e.stack } }, 'uncaught exception');
        shutdown('uncaughtException');
    });
}

start().catch((e) => {
    logger.fatal({ err: { message: e.message, stack: e.stack } }, 'server start failed');
    process.exit(1);
});