
// Creates a service user for AI agents. Give it ONLY the permissions agents need.
require('dotenv').config();
const { connectDB, disconnectDB } = require('../src/config/db');
const Hospital = require('../src/modules/hospitals/hospital.model');
const Role = require('../src/modules/roles/role.model');
const User = require('../src/modules/users/user.model');
const PERMISSIONS = require('../src/shared/constants/permissions');

const AGENT_ROLE = 'ai_agent';
const AGENT_PERMISSIONS = [
    PERMISSIONS.PATIENT_READ,
    PERMISSIONS.APPOINTMENT_READ,
    PERMISSIONS.APPOINTMENT_CREATE,
    PERMISSIONS.DOCTOR_READ,
    PERMISSIONS.MEDICAL_RECORD_READ,
    PERMISSIONS.BILLING_READ,
];

async function run() {
    const [hospitalCode, email, password] = process.argv.slice(2);
    if (!hospitalCode || !email || !password) {
        console.log('Usage: node scripts/createAgentUser.js <hospitalCode> <email> <password>');
        process.exit(1);
    }
    await connectDB();
    const hospital = await Hospital.findOne({ code: hospitalCode.toUpperCase() });
    if (!hospital) { console.error('Hospital not found'); process.exit(1); }

    let role = await Role.findOne({ hospitalId: hospital._id, name: AGENT_ROLE });
    if (!role) {
        role = await Role.create({
            hospitalId: hospital._id,
            name: AGENT_ROLE,
            displayName: 'AI Agent',
            permissions: AGENT_PERMISSIONS,
            isSystem: true,
        });
        console.log(`Created role ${AGENT_ROLE} with ${AGENT_PERMISSIONS.length} permissions`);
    }

    let user = await User.findOne({ hospitalId: hospital._id, email: email.toLowerCase() });
    if (user) {
        if (!user.roles.includes(role._id)) user.roles.push(role._id);
        user.passwordHash = password;
        await user.save();
        console.log(`Updated existing agent user: ${email}`);
    } else {
        user = await User.create({
            hospitalId: hospital._id,
            name: 'AI Service Account',
            email: email.toLowerCase(),
            passwordHash: password,
            roles: [role._id],
            status: 'active',
            emailVerified: true,
        });
        console.log(`Created agent user: ${email}`);
    }
    await disconnectDB();
}

run().catch((e) => { console.error(e); process.exit(1); });