// src/config/transactionSupport.js
// Detects whether the connected MongoDB is a replica set (supports transactions).
// Standalone instances don't. Production MUST use a replica set.
// Note: this helper only gates transactions. It does NOT make multi-write ops
// atomic on standalone. For those ops, standalone MongoDB is unsafe — see per-module notes.

const mongoose = require('mongoose');

let supported = false;
let detected = false;

async function detect() {
    try {
        const info = await mongoose.connection.db.admin().command({ hello: 1 });
        supported = Boolean(info.setName) || info.msg === 'isdbgrid';
    } catch {
        supported = false;
    }
    detected = true;
    console.log(`[DB] Transactions ${supported ? 'ENABLED (replica set)' : 'DISABLED (standalone)'}`);
    console.log(`[DB] ${supported ? '✓' : '⚠'}  ${supported ? 'Multi-document workflows are atomic.' : 'Admissions and PO receipts are NOT atomic on standalone. Enable a replica set before production use.'}`);
    return supported;
}

function supportsTransactions() { return supported; }
function isDetected() { return detected; }

module.exports = { detect, supportsTransactions, isDetected };