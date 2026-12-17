// scripts/auditIndexes.js
require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../src/config/db');

// Load all models so Mongoose registers their schemas
require('../src/modules/hospitals/hospital.model');
require('../src/modules/users/user.model');
require('../src/modules/patients/patient.model');
require('../src/modules/appointments/appointment.model');
require('../src/modules/prescriptions/prescription.model');
require('../src/modules/laboratory/labOrder.model');
require('../src/modules/pharmacy/medicine.model');
require('../src/modules/billing/invoice.model');
require('../src/modules/admissions/admission.model');
require('../src/modules/wards/ward.model');
require('../src/modules/beds/bed.model');
require('../src/modules/nursing/vital.model');
require('../src/modules/nursing/nursingNote.model');
require('../src/modules/notifications/notification.model');
require('../src/modules/documents/document.model');
require('../src/modules/audit/auditLog.model');
require('../src/events/outbox.model');

async function run() {
    await connectDB();
    const models = mongoose.modelNames();
    console.log('\nIndex audit\n');
    for (const name of models) {
        const model = mongoose.model(name);
        const collection = model.collection;
        let indexes = [];
        try {
            indexes = await collection.indexes();
        } catch {
            console.log(`${name}: (collection not created yet)`);
            continue;
        }
        console.log(`${name} (${indexes.length} indexes)`);
        for (const idx of indexes) {
            const keys = Object.keys(idx.key || {}).map((k) => `${k}:${idx.key[k]}`).join(', ');
            const flags = [];
            if (idx.unique) flags.push('UNIQUE');
            if (idx.sparse) flags.push('SPARSE');
            if (idx.expireAfterSeconds !== undefined) flags.push(`TTL(${idx.expireAfterSeconds}s)`);
            console.log(`  - ${idx.name || keys} [${keys}] ${flags.join(' ')}`);
        }
    }

    console.log('\nModels with only the default _id index:');
    for (const name of models) {
        const model = mongoose.model(name);
        try {
            const indexes = await model.collection.indexes();
            if (indexes.length <= 1) console.log(`  - ${name}`);
        } catch {}
    }

    await disconnectDB();
}

run().catch((e) => {
    console.error(e);
    process.exit(1);
});
