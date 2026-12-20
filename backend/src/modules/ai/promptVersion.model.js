
// Each prompt has a lineage of versions. Agents reference a promptVersionId.
const mongoose = require('mongoose');

const promptVersionSchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
    name: { type: String, required: true },              // 'appointment_agent.system'
    version: { type: Number, required: true },           // 1, 2, 3
    content: { type: String, required: true },
    description: String,
    active: { type: Boolean, default: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    // Usage stats (updated lazily)
    usageCount: { type: Number, default: 0 },
    // Latest evaluation result if any
    lastEvalScore: { type: Number },
    lastEvalAt: Date,
  },
  { timestamps: true }
);

promptVersionSchema.index({ hospitalId: 1, name: 1, version: 1 }, { unique: true });
promptVersionSchema.index({ hospitalId: 1, name: 1, active: 1 });

module.exports = mongoose.model('PromptVersion', promptVersionSchema);