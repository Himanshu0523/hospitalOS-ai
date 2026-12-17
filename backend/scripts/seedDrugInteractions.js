
require('dotenv').config();
const { connectDB, disconnectDB } = require('../src/config/db');
const DrugInteraction = require('../src/modules/pharmacy/drugInteraction.model');

// Small illustrative set — NOT clinical-grade.
// Replace with a validated database for production.
const REFERENCE = [
    { drugA: 'warfarin', drugB: 'aspirin', severity: 'major', description: 'Increased bleeding risk.', management: 'Monitor INR; consider alternative.' },
    { drugA: 'warfarin', drugB: 'ibuprofen', severity: 'major', description: 'Increased bleeding risk.', management: 'Avoid; use paracetamol instead.' },
    { drugA: 'simvastatin', drugB: 'clarithromycin', severity: 'contraindicated', description: 'Risk of rhabdomyolysis.', management: 'Avoid combination.' },
    { drugA: 'metformin', drugB: 'contrast', severity: 'moderate', description: 'Risk of lactic acidosis with IV contrast.', management: 'Hold metformin 48h around contrast.' },
    { drugA: 'amoxicillin', drugB: 'methotrexate', severity: 'moderate', description: 'Increased methotrexate toxicity.', management: 'Monitor CBC; adjust dose.' },
];

async function run() {
    await connectDB();
    let created = 0;
    for (const r of REFERENCE) {
        const exists = await DrugInteraction.findOne({
            $or: [
                { drugA: r.drugA, drugB: r.drugB },
                { drugA: r.drugB, drugB: r.drugA },
            ],
        });
        if (!exists) {
            await DrugInteraction.create(r);
            created++;
        }
    }
    console.log(`[seedDrugInteractions] created ${created} new interaction(s)`);
    await disconnectDB();
}

run().catch((e) => { console.error(e); process.exit(1); });