
require('dotenv').config();
const { connectDB, disconnectDB } = require('../src/config/db');
const { ApprovalRoutingRule } = require('../src/modules/approvals/approvalRouting.service');

const RULES = [
  {
    action: 'invoice.refund',
    requiredRoles: ['billing_executive', 'hospital_admin', 'super_admin'],
    expiresInMinutes: 2880,   // 2 days
    priority: 10,
  },
  {
    action: 'appointment.create',
    requiredRoles: ['receptionist', 'doctor', 'hospital_admin', 'super_admin'],
    expiresInMinutes: 1440,   // 1 day
    priority: 20,
  },
  {
    action: 'agent.invoke.*',
    requiredRoles: ['hospital_admin', 'super_admin'],
    expiresInMinutes: 4320,
    priority: 50,
  },
  {
    action: 'tool.invoke.*',
    requiredRoles: ['hospital_admin', 'super_admin'],
    expiresInMinutes: 4320,
    priority: 50,
  },
  {
    action: 'pharmacy.purchase_order',
    requiredRoles: ['pharmacist', 'hospital_admin', 'super_admin'],
    expiresInMinutes: 1440,
    priority: 15,
  },
];

async function run() {
    await connectDB();
    let created = 0;
    for (const r of RULES) {
        const exists = await ApprovalRoutingRule.findOne({ hospitalId: null, action: r.action });
        if (exists) continue;
        await ApprovalRoutingRule.create({ ...r, hospitalId: null, enabled: true });
        created++;
    }
    console.log(`[seedApprovalRouting] created=${created} (global)`);
    await disconnectDB();
}
run().catch((e) => { console.error(e); process.exit(1); });