
require('dotenv').config();
const { connectDB, disconnectDB } = require('../src/config/database');
const Hospital = require('../src/modules/hospitals/hospital.model');
const User = require('../src/modules/users/user.model');
const workflowService = require('../src/modules/automation/workflow.service');
const Workflow = require('../src/modules/automation/workflow.model');
const AgentTool = require('../src/modules/automation/agentTool.model');

async function run() {
    const hospitalCode = process.argv[2] || 'HOSP001';
    await connectDB();

    const hospital = await Hospital.findOne({ code: hospitalCode.toUpperCase() });
    if (!hospital) {
        console.error('Hospital not found');
        process.exit(1);
    }

    const admin = await User.findOne({ hospitalId: hospital._id, status: 'active' });
    if (!admin) {
        console.error('No admin user found');
        process.exit(1);
    }

    const seeds = [
        {
            name: 'Appointment confirmation (basic)',
            description: 'Notifies when an appointment is created',
            trigger: { type: 'event', event: 'appointment.created' },
            nodes: [
                { id: 'trigger', type: 'trigger', config: {} },
                { id: 'notify', type: 'notify', config: { title: 'Appointment booked', body: 'A new appointment was booked for {{appointmentId}}' } },
            ],
            edges: [{ from: 'trigger', to: 'notify' }],
        },
        {
            name: 'AI appointment proposal workflow',
            description: 'Validates appointment event and requires human approval before notifying',
            trigger: { type: 'event', event: 'appointment.created' },
            nodes: [
                { id: 'trigger', type: 'trigger', config: {} },
                { id: 'validate', type: 'validate', config: { schema: 'appointment' } },
                { id: 'approval', type: 'approval', config: { required: true, reason: 'Verify appointment details before notifying patient' } },
                { id: 'notify', type: 'notify', config: { title: 'Appointment approved', body: 'The appointment was reviewed and approved' } },
            ],
            edges: [
                { from: 'trigger', to: 'validate' },
                { from: 'validate', to: 'approval' },
                { from: 'approval', to: 'notify' },
            ],
        },
    ];

    for (const seed of seeds) {
        const existing = await Workflow.findOne({ hospitalId: hospital._id, name: seed.name });
        if (existing) {
            console.log(`Workflow exists: ${seed.name} (id=${existing._id})`);
            continue;
        }
        const w = await workflowService.create(hospital._id, admin._id, seed);
        await workflowService.publish(hospital._id, w._id, admin._id);
        console.log(`Created + published: ${seed.name} (id=${w._id})`);
    }

    // 7.2 Register tools in agentTools collection
    const TOOLS = [
        { name: 'log', displayName: 'Log message', kind: 'node_internal', description: 'Logs a message in the execution trail' },
        { name: 'noop', displayName: 'No-op', kind: 'node_internal', description: 'Placeholder tool that does nothing' },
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

run().catch((e) => {
    console.error(e);
    process.exit(1);
});