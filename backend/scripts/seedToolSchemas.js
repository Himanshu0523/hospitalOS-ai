
require('dotenv').config();
const { connectDB, disconnectDB } = require('../src/config/database');
const AgentTool = require('../src/modules/automation/agentTool.model');

const TOOLS = [
  {
    name: 'get_patient',
    kind: 'node_api',
    config: { method: 'GET', path: '/patients/:id' },
    inputSchema: {
      requiredFields: ['id'],
      fields: { id: 'string' },
    },
    requiredPermissions: ['patient:read'],
    rateLimitPerMinute: 120,
    rateLimitPerUserPerMinute: 30,
  },
  {
    name: 'get_appointments',
    kind: 'node_api',
    config: { method: 'GET', path: '/appointments' },
    inputSchema: {
      fields: {
        patientId: 'string',
        doctorId: 'string',
        status: { type: 'string', enum: ['scheduled','checked_in','completed','cancelled'] },
      },
    },
    requiredPermissions: ['appointment:read'],
    rateLimitPerMinute: 120,
    rateLimitPerUserPerMinute: 30,
  },
  {
    name: 'check_doctor_availability',
    kind: 'node_api',
    config: { method: 'GET', path: '/doctor-schedules' },
    inputSchema: { fields: { doctorId: 'string' } },
    requiredPermissions: ['doctor:read'],
    rateLimitPerMinute: 60,
    rateLimitPerUserPerMinute: 20,
  },
  {
    name: 'create_appointment_proposal',
    kind: 'ai_service',
    config: { path: '/tools/propose-appointment' },
    inputSchema: {
      requiredFields: ['patient_id', 'doctor_id', 'when_iso'],
      fields: { patient_id: 'string', doctor_id: 'string', when_iso: 'string', reason: 'string' },
    },
    requiresApproval: true,
    rateLimitPerMinute: 30,
    rateLimitPerUserPerMinute: 10,
  },
  {
    name: 'get_inventory_stock',
    kind: 'node_api',
    config: { method: 'GET', path: '/inventory/items' },
    inputSchema: { fields: { search: 'string' } },
    requiredPermissions: ['pharmacy:read'],
    rateLimitPerMinute: 60,
    rateLimitPerUserPerMinute: 20,
  },
  {
    name: 'create_purchase_request',
    kind: 'ai_service',
    config: { path: '/tools/purchase-request' },
    inputSchema: {
      requiredFields: ['items'],
      fields: { items: 'array', supplierId: 'string', totalAmount: 'number' },
    },
    requiresApproval: true,
    rateLimitPerMinute: 10,
    rateLimitPerUserPerMinute: 5,
  },
  {
    name: 'get_invoice',
    kind: 'node_api',
    config: { method: 'GET', path: '/invoices/:id' },
    inputSchema: { requiredFields: ['id'], fields: { id: 'string' } },
    requiredPermissions: ['billing:read'],
    rateLimitPerMinute: 120,
    rateLimitPerUserPerMinute: 30,
  },
  {
    name: 'send_notification',
    kind: 'node_internal',
    config: {},
    inputSchema: { fields: { title: 'string', body: 'string' } },
    rateLimitPerMinute: 300,
    rateLimitPerUserPerMinute: 60,
  },
  {
    name: 'get_lab_status',
    kind: 'node_api',
    config: { method: 'GET', path: '/lab-orders' },
    inputSchema: { fields: { patientId: 'string', status: 'string' } },
    requiredPermissions: ['lab_order:read'],
    rateLimitPerMinute: 120,
    rateLimitPerUserPerMinute: 30,
  },
  {
    name: 'get_bed_availability',
    kind: 'node_api',
    config: { method: 'GET', path: '/wards' },
    inputSchema: { fields: {} },
    requiredPermissions: ['admission:read'],
    rateLimitPerMinute: 60,
    rateLimitPerUserPerMinute: 20,
  },
];

async function run() {
  await connectDB();
  let created = 0, updated = 0;

  for (const t of TOOLS) {
    const existing = await AgentTool.findOne({ name: t.name });
    if (existing) {
      await AgentTool.updateOne({ _id: existing._id }, { $set: { ...t, enabled: existing.enabled } });
      updated++;
    } else {
      await AgentTool.create({ ...t, enabled: true, displayName: t.displayName || t.name });
      created++;
    }
  }

  console.log(`[seedToolSchemas] created=${created} updated=${updated}`);
  await disconnectDB();
}

run().catch((e) => { console.error(e); process.exit(1); });