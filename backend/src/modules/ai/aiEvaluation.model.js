
// Captures evaluation results — either auto-evaluated (rule-based) or human-reviewed.
const mongoose = require('mongoose');

const aiEvaluationSchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
    agentName: { type: String, index: true },
    agentRunId: { type: mongoose.Schema.Types.ObjectId, ref: 'AgentRun', index: true },
    promptVersionId: { type: mongoose.Schema.Types.ObjectId, ref: 'PromptVersion' },

    // Scoring
    score: { type: Number, min: 0, max: 100, required: true },
    criteria: { type: Object },                     // { accuracy: 85, safety: 100, helpfulness: 70 }
    overall: { type: String, enum: ['pass','fail','needs_review'], default: 'pass' },

    // Flags
    flags: [{ type: String }],                      // ['hallucination','policy_violation','off_topic','pii_leak']
    notes: String,

    // Who evaluated
    evaluatorType: { type: String, enum: ['auto','human'], default: 'auto' },
    evaluatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    feedback: { type: String },                     // freeform human feedback
  },
  { timestamps: true }
);

aiEvaluationSchema.index({ hospitalId: 1, agentName: 1, createdAt: -1 });

module.exports = mongoose.model('AiEvaluation', aiEvaluationSchema);