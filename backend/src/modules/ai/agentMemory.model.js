
// Scoped key/value memory per agent + user + hospital. Not conversation history —
// this is durable facts the agent has learned (preferences, context) across sessions.
const mongoose = require('mongoose');

const agentMemorySchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },        // null = hospital-wide
    agentName: { type: String, required: true, index: true },
    key: { type: String, required: true },                                             // e.g. 'preferred_language'
    value: mongoose.Schema.Types.Mixed,
    kind: { type: String, enum: ['preference','fact','instruction'], default: 'fact' },
    // Retention
    expiresAt: { type: Date, index: { expires: 0 } },   // TTL — auto-delete
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

agentMemorySchema.index({ hospitalId: 1, userId: 1, agentName: 1, key: 1 }, { unique: true });
agentMemorySchema.index({ hospitalId: 1, agentName: 1, key: 1 });

module.exports = mongoose.model('AgentMemory', agentMemorySchema);