
// Simple ordered migration runner.
// Files live in scripts/migrations/*.js and export an `up` function.
// Each migration is applied once and recorded in the `_migrations` collection.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../src/config/db');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

async function ensureCollection() {
    const db = mongoose.connection.db;
    const cols = await db.listCollections({ name: '_migrations' }).toArray();
    if (cols.length === 0) {
        await db.createCollection('_migrations');
        await db.collection('_migrations').createIndex({ name: 1 }, { unique: true });
    }
}

async function run() {
    await connectDB();
    await ensureCollection();

    if (!fs.existsSync(MIGRATIONS_DIR)) {
        console.log('[migrate] no migrations directory found');
        await disconnectDB();
        return;
    }

    const files = fs.readdirSync(MIGRATIONS_DIR)
        .filter((f) => f.endsWith('.js'))
        .sort();

    const applied = new Set(
        (await mongoose.connection.db.collection('_migrations').find().toArray()).map((d) => d.name)
    );

    let count = 0;
    for (const file of files) {
        if (applied.has(file)) continue;
        console.log(`[migrate] applying ${file}`);
        const mod = require(path.join(MIGRATIONS_DIR, file));
        if (typeof mod.up !== 'function') {
            console.warn(`[migrate] ${file} has no up() - skipped`);
            continue;
        }
        await mod.up({ mongoose, db: mongoose.connection.db });
        await mongoose.connection.db.collection('_migrations').insertOne({
            name: file,
            appliedAt: new Date(),
        });
        count++;
    }

    console.log(`[migrate] ${count} migration(s) applied.`);
    await disconnectDB();
}

run().catch((e) => {
    console.error(e);
    process.exit(1);
});
