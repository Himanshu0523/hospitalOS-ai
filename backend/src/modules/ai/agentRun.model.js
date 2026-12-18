
const mongoose = require('mongoose');

const agentRunSchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    agentName: { type: String, required: true },     // 'appointment_agent', 'billing_agent'
    intent: String,
    input: Object,                                   // sanitized — no raw PII in logs
    output: Object,
    toolCalls: [{
      tool: String,
      input: Object,
      outputSummary: String,
      durationMs: Number,
      at: Date,
    }],
    status: { type: String, enum: ['success','failed','pending_approval'], default: 'success', index: true },
    error: String,
    durationMs: Number,
    requiresHumanApproval: { type: Boolean, default: false },
    approvalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Approval' },
    workflowExecutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowExecution', index: true },
  },
  { timestamps: true }
);

agentRunSchema.index({ hospitalId: 1, userId: 1, createdAt: -1 });
agentRunSchema.index({ hospitalId: 1, agentName: 1, createdAt: -1 });

module.exports = mongoose.model('AgentRun', agentRunSchema);