require('dotenv').config();
const { connectDB, disconnectDB } = require('../src/config/db');
const LabReference = require('../src/modules/laboratory/labReference.model');

const REFERENCE = [
  { code: 'HGB', name: 'Hemoglobin', unit: 'g/dL', sex: 'male',   ageMinYears: 18, ageMaxYears: 120, low: 13.5, high: 17.5, criticalLow: 7, criticalHigh: 20 },
  { code: 'HGB', name: 'Hemoglobin', unit: 'g/dL', sex: 'female', ageMinYears: 18, ageMaxYears: 120, low: 12.0, high: 15.5, criticalLow: 7, criticalHigh: 20 },
  { code: 'WBC', name: 'White Blood Cells', unit: '10^9/L', sex: 'any', ageMinYears: 18, ageMaxYears: 120, low: 4.0, high: 11.0, criticalLow: 2, criticalHigh: 30 },
  { code: 'PLT', name: 'Platelets', unit: '10^9/L', sex: 'any', ageMinYears: 18, ageMaxYears: 120, low: 150, high: 450, criticalLow: 50, criticalHigh: 1000 },
  { code: 'GLU', name: 'Glucose (fasting)', unit: 'mg/dL', sex: 'any', ageMinYears: 18, ageMaxYears: 120, low: 70, high: 100, criticalLow: 40, criticalHigh: 500 },
];

async function run() {
    await connectDB();
    let created = 0;
    for (const r of REFERENCE) {
        const exists = await LabReference.findOne({ code: r.code, sex: r.sex, ageMinYears: r.ageMinYears });
        if (!exists) { await LabReference.create(r); created++; }
    }
    console.log(`[seedLabReferences] created ${created} reference(s)`);
    await disconnectDB();
}
run().catch((e) => { console.error(e); process.exit(1); });