
// Usage: node scripts/createSuperAdmin.js <hospitalCode> <email> <password> <name>
require('dotenv').config();
const { connectDB, disconnectDB } = require('../src/config/db');
const Hospital = require('../src/modules/hospitals/hospital.model');
const Role = require('../src/modules/roles/role.model');
const User = require('../src/modules/users/user.model');
const ROLES = require('../src/shared/constants/roles');

async function run() {
    const [hospitalCode, email, password, name] = process.argv.slice(2);
    if (!hospitalCode || !email || !password) {
        console.log('Usage: node scripts/createSuperAdmin.js <hospitalCode> <email> <password> [name]');
        process.exit(1);
    }
    await connectDB();

    const hospital = await Hospital.findOne({ code: hospitalCode.toUpperCase() });
    if (!hospital) {
        console.error(`Hospital ${hospitalCode} not found. Create it first.`);
        process.exit(1);
    }

    const role = await Role.findOne({ hospitalId: hospital._id, name: ROLES.SUPER_ADMIN });
    if (!role) {
        console.error('super_admin role missing. Run seedRoles first.');
        process.exit(1);
    }

    let user = await User.findOne({ hospitalId: hospital._id, email: email.toLowerCase() });
    if (user) {
        if (!user.roles.includes(role._id)) user.roles.push(role._id);
        user.passwordHash = password; // will be hashed in pre-save
        await user.save();
        console.log(`[createSuperAdmin] Updated existing user: ${email}`);
    } else {
        user = await User.create({
            hospitalId: hospital._id,
            name: name || 'Super Admin',
            email: email.toLowerCase(),
            passwordHash: password,
            roles: [role._id],
            status: 'active',
            emailVerified: true,
        });
        console.log(`[createSuperAdmin] Created user: ${email}`);
    }
    await disconnectDB();
}

run().catch((e) => { console.error(e); process.exit(1); });