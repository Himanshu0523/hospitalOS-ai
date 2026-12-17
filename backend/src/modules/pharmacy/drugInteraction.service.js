const DrugInteraction = require('./drugInteraction.model');

function normalize(name) {
    return (name || '').toLowerCase().trim().split(/\s+/)[0]; // first word = generic often
}

async function checkInteractions(medicineNames) {
    if (!medicineNames || medicineNames.length < 2) return [];
    const norm = medicineNames.map(normalize).filter(Boolean);
    const pairs = [];
    for (let i = 0; i < norm.length; i++) {
        for (let j = i + 1; j < norm.length; j++) {
            const [a, b] = norm[i] < norm[j] ? [norm[i], norm[j]] : [norm[j], norm[i]];
            pairs.push({ a, b });
        }
    }
    const or = pairs.map(({ a, b }) => ({ drugA: a, drugB: b }));
    if (or.length === 0) return [];
    const hits = await DrugInteraction.find({ $or: or }).lean();
    return hits.map((h) => ({
        drugs: [h.drugA, h.drugB],
        severity: h.severity,
        description: h.description,
        management: h.management,
        source: h.source,
    }));
}

module.exports = { checkInteractions };