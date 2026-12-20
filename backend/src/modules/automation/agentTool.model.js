// src/modules/automation/agentTool.model.js
const mongoose = require('mongoose');

const agentToolSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    displayName: { type: String },
    description: { type: String, maxlength: 1000 },
    kind: {
      type: String,
      enum: ['node_internal', 'node_api', 'ai_service'],
      required: true,
      default: 'node_internal',
    },
    config: Object,

    inputSchema: Object,
    outputSchema: Object,

    requiredPermissions: [String],
    allowedRoles: [String],
    requiresApproval: { type: Boolean, default: false },

    rateLimitPerMinute: { type: Number, default: 60, min: 1, max: 10000 },
    rateLimitPerUserPerMinute: { type: Number, default: 20, min: 1, max: 5000 },

    enabled: { type: Boolean, default: true, index: true },

    lastUsedAt: Date,
    totalCalls: { type: Number, default: 0 },
    totalErrors: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Only the text index — no duplicate enabled index
agentToolSchema.index({ name: 'text' });

module.exports = mongoose.model('AgentTool', agentToolSchema);
