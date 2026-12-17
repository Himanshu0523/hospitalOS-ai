
const LabReference = require('./labReference.model');

function ageFromDob(dob) {
    if (!dob) return null;
    const now = new Date();
    const d = new Date(dob);
    let age = now.getFullYear() - d.getFullYear();
    const m = now.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
    return age;
}

async function findFor({ code, patientGender, patientDob }) {
    const age = ageFromDob(patientDob);
    const gender = patientGender || 'any';

    // Try specific sex match first
    let ref = await LabReference.findOne({
        code: code.toUpperCase(),
        sex: { $in: [gender, 'any'] },
        ageMinYears: { $lte: age ?? 120 },
        ageMaxYears: { $gte: age ?? 0 },
    }).sort({ sex: -1 }).lean();

    if (!ref) {
        // Fallback: any age, any sex
        ref = await LabReference.findOne({ code: code.toUpperCase() }).lean();
    }
    return ref;
}

function flagValue(numericValue, ref) {
    if (numericValue == null || isNaN(numericValue) || !ref) return 'normal';
    if (ref.criticalLow != null && numericValue < ref.criticalLow) return 'critical';
    if (ref.criticalHigh != null && numericValue > ref.criticalHigh) return 'critical';
    if (ref.low != null && numericValue < ref.low) return 'low';
    if (ref.high != null && numericValue > ref.high) return 'high';
    return 'normal';
}

// Given a lab order's tests and results, enrich each result with the reference + flag
async function enrichResults(patient, results) {
    const out = [];
    for (const r of results) {
        const ref = await findFor({
            code: r.code,
            patientGender: patient?.gender,
            patientDob: patient?.dateOfBirth,
        });
        const numeric = parseFloat(r.value);
        const autoFlag = flagValue(numeric, ref);
        out.push({
            ...r,
            unit: r.unit || ref?.unit,
            referenceRange: r.referenceRange || (ref ? `${ref.low ?? ''}-${ref.high ?? ''} ${ref.unit || ''}`.trim() : undefined),
            flag: r.flag || autoFlag,
            autoFlag,
        });
    }
    return out;
}

module.exports = { findFor, flagValue, enrichResults };