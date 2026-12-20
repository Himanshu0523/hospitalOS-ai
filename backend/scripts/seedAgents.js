
require('dotenv').config();
const { connectDB, disconnectDB } = require('../src/config/database');
const Hospital = require('../src/modules/hospitals/hospital.model');
const AgentRegistry = require('../src/modules/automation/agentRegistry.model');
const AgentTool = require('../src/modules/automation/agentTool.model');

// Base URL of the Python AI service
const AI_BASE = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';

const AGENTS = [
    {
        name: 'appointment_agent',
        displayName: 'Appointment Agent',
        description: 'Books appointments, checks availability, proposes slots',
        endpoint: `${AI_BASE}/agents/appointment`,
        provider: process.env.LLM_DEFAULT_PROVIDER || 'none',
        model: 'gemini-1.5-flash',
        allowedTools: ['get_patient', 'get_appointments', 'check_doctor_availability', 'create_appointment_proposal'],
        allowedRoles: ['doctor', 'receptionist', 'hospital_admin', 'super_admin', 'ai_agent'],
        requiresApproval: true,
    },
    {
        name: 'patient_support_agent',
        displayName: 'Patient Support Agent',
        description: 'Answers administrative queries, helps navigate the system',
        endpoint: `${AI_BASE}/agents/patient-support`,
        provider: process.env.LLM_DEFAULT_PROVIDER || 'none',
        model: 'gemini-1.5-flash',
        allowedTools: ['get_patient', 'get_appointments'],
        allowedRoles: ['receptionist', 'hospital_admin', 'super_admin', 'ai_agent'],
        requiresApproval: false,
    },
    {
        name: 'inventory_agent',
        displayName: 'Inventory Agent',
        description: 'Monitors stock, proposes purchase requests',
        endpoint: `${AI_BASE}/agents/inventory`,
        provider: process.env.LLM_DEFAULT_PROVIDER || 'none',
        model: 'gemini-1.5-flash',
        allowedTools: ['get_inventory_stock', 'create_purchase_request'],
        allowedRoles: ['inventory_manager', 'pharmacist', 'hospital_admin', 'super_admin', 'ai_agent'],
        requiresApproval: true,
    },
    {
        name: 'billing_agent',
        displayName: 'Billing Agent',
        description: 'Summarizes invoices, alerts on overdue payments',
        endpoint: `${AI_BASE}/agents/billing`,
        provider: process.env.LLM_DEFAULT_PROVIDER || 'none',
        model: 'gemini-1.5-flash',
        allowedTools: ['get_invoice', 'send_notification'],
        allowedRoles: ['billing_executive', 'hospital_admin', 'super_admin', 'ai_agent'],
        requiresApproval: false,
    },
    {
        name: 'laboratory_agent',
        displayName: 'Laboratory Coordination Agent',
        description: 'Tracks lab report status, notifies on completion',
        endpoint: `${AI_BASE}/agents/laboratory`,
        provider: process.env.LLM_DEFAULT_PROVIDER || 'none',
        model: 'gemini-1.5-flash',
        allowedTools: ['get_lab_status', 'send_notification'],
        allowedRoles: ['lab_technician', 'doctor', 'hospital_admin', 'super_admin', 'ai_agent'],
        requiresApproval: false,
    },
    {
        name: 'operations_agent',
        displayName: 'Hospital Operations Agent',
        description: 'Operational reports, bed availability, administrative alerts',
        endpoint: `${AI_BASE}/agents/operations`,
        provider: process.env.LLM_DEFAULT_PROVIDER || 'none',
        model: 'gemini-1.5-flash',
        allowedTools: ['get_bed_availability', 'send_notification'],
        allowedRoles: ['hospital_admin', 'ward_manager', 'super_admin', 'ai_agent'],
        requiresApproval: false,
    },
];

async function run() {
    const hospitalCode = process.argv[2] || 'HOSP001';
    await connectDB();
    const hospital = await Hospital.findOne({ code: hospitalCode.toUpperCase() });
    if (!hospital) { console.error('Hospital not found'); process.exit(1); }

    for (const a of AGENTS) {
        const exists = await AgentRegistry.findOne({ hospitalId: hospital._id, name: a.name });
        if (exists) {
            console.log(`Agent exists: ${a.name}`);
            continue;
        }
        await AgentRegistry.create({ ...a, hospitalId: hospital._id, enabled: true });
        console.log(`Created agent: ${a.name}`);
    }

    // Register common tool stubs
    const TOOLS = [
        { name: 'get_patient', displayName: 'Get Patient', kind: 'node_api', config: { method: 'GET', path: '/patients/:id' } },
        { name: 'get_appointments', displayName: 'Get Appointments', kind: 'node_api', config: { method: 'GET', path: '/appointments' } },
        { name: 'check_doctor_availability', displayName: 'Check Doctor Availability', kind: 'node_api', config: { method: 'GET', path: '/doctor-schedules' } },
        { name: 'create_appointment_proposal', displayName: 'Create Appointment Proposal', kind: 'ai_service', config: { path: '/tools/propose-appointment' } },
        { name: 'get_inventory_stock', displayName: 'Get Inventory Stock', kind: 'node_api', config: { method: 'GET', path: '/inventory/items' } },
        { name: 'create_purchase_request', displayName: 'Create Purchase Request', kind: 'ai_service', config: { path: '/tools/purchase-request' } },
        { name: 'get_invoice', displayName: 'Get Invoice', kind: 'node_api', config: { method: 'GET', path: '/invoices/:id' } },
        { name: 'send_notification', displayName: 'Send Notification', kind: 'node_internal', config: {} },
        { name: 'get_lab_status', displayName: 'Get Lab Status', kind: 'node_api', config: { method: 'GET', path: '/lab-orders' } },
        { name: 'get_bed_availability', displayName: 'Get Bed Availability', kind: 'node_api', config: { method: 'GET', path: '/wards' } },
    ];
    for (const t of TOOLS) {
        await AgentTool.findOneAndUpdate(
            { name: t.name },
            { $setOnInsert: { ...t, enabled: true } },
            { upsert: true }
        );
    }
    console.log(`Tools seeded: ${TOOLS.length}`);

    await disconnectDB();
}

run().catch((e) => { console.error(e); process.exit(1); });