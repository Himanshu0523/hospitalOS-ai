
require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../src/config/db');
const Permission = require('../src/modules/permissions/permission.model');
const PERMISSIONS = require('../src/shared/constants/permissions');

async function run() {
    await connectDB();
    let created = 0;
    for (const key of Object.values(PERMISSIONS)) {
        const [resource, action] = key.split(':');
        const exists = await Permission.findOne({ key });
        if (!exists) {
            await Permission.create({ key, resource, action, description: `${action} ${resource}` });
            created++;
        }
    }
    console.log(`[seedPermissions] Created ${created} new permission(s). Total defined: ${Object.keys(PERMISSIONS).length}`);
    await disconnectDB();
}

run().catch((e) => { console.error(e); process.exit(1); });