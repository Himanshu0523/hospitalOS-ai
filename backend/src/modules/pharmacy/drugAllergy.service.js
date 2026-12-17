// Compares prescribed medicines against the patient's recorded allergies.
// Patient.allergies is an array of free-text strings (e.g. "penicillin", "sulfa drugs").
// Matching is substring-based on generic names — refine with an alias table later.

function normalize(s) {
  return (s || '').toLowerCase().trim();
}

function checkAllergies(patientAllergies = [], medicineNames = []) {
  const alerts = [];
  for (const allergy of patientAllergies) {
    const a = normalize(allergy);
    if (!a) continue;
    for (const med of medicineNames) {
      const m = normalize(med);
      if (!m) continue;
      // Simple substring / prefix match — refine with an alias map
      if (m.includes(a) || a.includes(m)) {
        alerts.push({
          allergy,
          medicine: med,
          severity: 'major',
          message: `Patient is allergic to "${allergy}". "${med}" may cross-react — verify before dispensing.`,
        });
      }
    }
  }
  return alerts;
}

module.exports = { checkAllergies };