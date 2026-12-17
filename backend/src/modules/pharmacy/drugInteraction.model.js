// Reference table of known drug-drug interactions.
// In production this should be sourced from a clinically validated database
// (e.g. RxNorm, DrugBank, or a licensed interaction API).
// This model is an MVP skeleton — seed with a small reference set only.

const mongoose = require('mongoose');

const drugInteractionSchema = new mongoose.Schema(
  {
    drugA: { type: String, required: true, lowercase: true, trim: true },  // generic name
    drugB: { type: String, required: true, lowercase: true, trim: true },
    severity: { type: String, enum: ['minor','moderate','major','contraindicated'], required: true },
    description: { type: String, required: true },
    management: String,                      // suggested action
    source: String,                          // reference source
  },
  { timestamps: true }
);

// Enforce unordered uniqueness by keeping (drugA, drugB) sorted on write
drugInteractionSchema.index({ drugA: 1, drugB: 1 }, { unique: true });

drugInteractionSchema.pre('validate', function (next) {
  if (this.drugA && this.drugB && this.drugA > this.drugB) {
    const t = this.drugA; this.drugA = this.drugB; this.drugB = t;
  }
  next();
});

module.exports = mongoose.model('DrugInteraction', drugInteractionSchema);