const express = require('express');
const storage = require('../config/storage');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const authRoutes = require('../modules/auth/auth.routes');
const userRoutes = require('../modules/users/user.routes');
const departmentRoutes = require('../modules/departments/department.routes');
const patientRoutes = require('../modules/patients/patient.routes');
const appointmentRoutes = require('../modules/appointments/appointment.routes');
const doctorScheduleRoutes = require('../modules/doctors/doctorSchedule.routes');
const auditRoutes = require('../modules/audit/audit.routes');
const prescriptionRoutes = require('../modules/prescriptions/prescription.routes');
const labOrderRoutes = require('../modules/laboratory/labOrder.routes');
const medicineRoutes = require('../modules/pharmacy/medicine.routes');
const invoiceRoutes = require('../modules/billing/invoice.routes');
const wardRoutes = require('../modules/wards/ward.routes');
const admissionRoutes = require('../modules/admissions/admission.routes');
const nursingRoutes = require('../modules/nursing/nursing.routes');
const approvalRoutes = require('../modules/approvals/approval.routes');
const analyticsRoutes = require('../modules/analytics/analytics.routes');
const notificationRoutes = require('../modules/notifications/notification.routes');
const radiologyRoutes = require('../modules/radiology/radiology.routes');
const insuranceRoutes = require('../modules/insurance/insurance.routes');
const hrRoutes = require('../modules/hr/hr.routes');
const inventoryRoutes = require('../modules/inventory/inventory.routes');
const opdRoutes = require('../modules/opd/opd.routes');
const emergencyRoutes = require('../modules/emergency/emergency.routes');
const encounterRoutes = require('../modules/medical-records/encounter.routes');
const roleRoutes = require('../modules/roles/role.routes');
const documentRoutes = require('../modules/documents/document.routes');
const breakGlassRoutes = require('../modules/security/breakGlass.routes');
const consentRoutes = require('../modules/security/consent.routes');
const securityEventRoutes = require('../modules/security/securityEvent.routes');
const auditExportRoutes = require('../modules/audit/auditExport.routes');
const bloodbankRoutes = require('../modules/bloodbank/bloodbank.routes');
const ambulanceRoutes = require('../modules/ambulance/ambulance.routes');
const kitchenRoutes = require('../modules/kitchen/kitchen.routes');
const physiotherapyRoutes = require('../modules/physiotherapy/physiotherapy.routes');
const medicationAdminRoutes = require('../modules/nursing/medicationAdmin.routes');
const documentTemplateRoutes = require('../modules/medical-records/documentTemplate.routes');
const fhirRoutes = require('../modules/interop/fhir.routes');
const abdmRoutes = require('../modules/interop/abdm.routes');
const pacsRoutes = require('../modules/interop/pacs.routes');
const retentionRoutes = require('../modules/compliance/retention.routes');
const erasureRoutes = require('../modules/compliance/erasure.routes');
const agentRunRoutes = require('../modules/ai/agentRun.routes');
const aiRoutes = require('../modules/ai/ai.routes');
const workflowRoutes = require('../modules/automation/workflow.routes');
const executionRoutes = require('../modules/automation/execution.routes');
const agentRoutes = require('../modules/automation/agent.routes');
const toolRoutes = require('../modules/automation/tool.routes');
const conversationRoutes = require('../modules/ai/conversation.routes');
const memoryRoutes = require('../modules/ai/memory.routes');
const connectionRoutes = require('../modules/integrations/connection.routes');
const integrationRoutes = require('../modules/integrations/integration.routes');
const aiDashboardRoutes = require('../modules/ai/aiDashboard.routes');
const promptVersionRoutes = require('../modules/ai/promptVersion.routes');
const aiEvaluationRoutes = require('../modules/ai/aiEvaluation.routes');
const agentFeedbackRoutes = require('../modules/ai/agentFeedback.routes');
const alertRuleRoutes = require('../modules/ai/alertRule.routes');




const router = express.Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/departments', departmentRoutes);
router.use('/patients', patientRoutes);
router.use('/appointments', appointmentRoutes);
router.use('/doctor-schedules', doctorScheduleRoutes);
router.use('/audit-logs', auditRoutes);
router.use('/prescriptions', prescriptionRoutes);
router.use('/lab-orders', labOrderRoutes);
router.use('/medicines', medicineRoutes);
router.use('/invoices', invoiceRoutes);
router.use('/wards', wardRoutes);
router.use('/admissions', admissionRoutes);
router.use('/nursing', nursingRoutes);
router.use('/approvals', approvalRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/notifications', notificationRoutes);
router.use('/radiology', radiologyRoutes);
router.use('/insurance', insuranceRoutes);
router.use('/hr', hrRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/opd', opdRoutes);
router.use('/emergency', emergencyRoutes);
router.use('/encounters', encounterRoutes);
router.use('/roles', roleRoutes);
router.use('/documents', documentRoutes);
router.use('/break-glass', breakGlassRoutes);
router.use('/consents', consentRoutes);
router.use('/security-events', securityEventRoutes);
router.use('/audit-export', auditExportRoutes);
router.use('/bloodbank', bloodbankRoutes);
router.use('/ambulance', ambulanceRoutes);
router.use('/kitchen', kitchenRoutes);
router.use('/physiotherapy', physiotherapyRoutes);
router.use('/medication-admin', medicationAdminRoutes);
router.use('/document-templates', documentTemplateRoutes);
router.use('/fhir', fhirRoutes);
router.use('/abdm', abdmRoutes);
router.use('/pacs', pacsRoutes);
router.use('/compliance/retention', retentionRoutes);
router.use('/compliance/erasure', erasureRoutes);
router.use('/ai/agent-runs', agentRunRoutes);
router.use('/ai', aiRoutes);
router.use('/ai/conversations', conversationRoutes);
router.use('/ai/memory', memoryRoutes);
router.use('/ai/dashboard', aiDashboardRoutes);
router.use('/ai/prompts', promptVersionRoutes);
router.use('/ai/evaluations', aiEvaluationRoutes);
router.use('/ai/feedback', agentFeedbackRoutes);
router.use('/ai/alerts', alertRuleRoutes);
router.use('/automation/workflows', workflowRoutes);
router.use('/automation/executions', executionRoutes);
router.use('/automation/agents', agentRoutes);
router.use('/automation/tools', toolRoutes);
router.use('/integrations/connections', connectionRoutes);
router.use('/integrations', integrationRoutes);


// Local file download — validated by signed JWT token
router.get('/files/local/:token', async (req, res) => {
    try {
        if (storage.provider !== 'local') return res.status(404).end();
        const payload = jwt.verify(req.params.token, config.jwt.accessSecret);
        if (payload.purpose !== 'file-download') return res.status(403).end();
        const buf = await storage.getObjectBuffer(payload.key);
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Disposition', 'inline; filename="download"');
        res.send(buf);
    } catch {
        res.status(403).json({
            success: false,
            error: { code: 'INVALID_TOKEN', message: 'Download link expired or invalid' },
        });
    }
});

router.get('/', (_req, res) => {
    res.json({ success: true, data: { service: 'HospitalOS API', version: 'v1' } });
});

module.exports = router;