
// One row per LLM call. Used for cost tracking, dashboards, and billing attribution.
const mongoose = require('mongoose');

const aiUsageLogSchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    agentName: { type: String, index: true },
    agentRunId: { type: mongoose.Schema.Types.ObjectId, ref: 'AgentRun', index: true },
    workflowExecutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowExecution', index: true },
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', index: true },

    provider: { type: String, required: true },          // 'gemini','openai','ollama'
    model: { type: String, required: true },             // 'gemini-1.5-flash','gpt-4o-mini', etc.
    operation: { type: String, default: 'chat.completion' },

    promptTokens: { type: Number, default: 0 },
    completionTokens: { type: Number, default: 0 },
    totalTokens: { type: Number, default: 0 },
    estimatedCostUsd: { type: Number, default: 0 },

    latencyMs: Number,
    status: { type: String, enum: ['success', 'failed'], default: 'success', index: true },
    error: String,

    promptVersionId: { type: mongoose.Schema.Types.ObjectId, ref: 'PromptVersion' },
    metadata: Object,
  },
  { timestamps: true }
);

aiUsageLogSchema.index({ hospitalId: 1, createdAt: -1 });
aiUsageLogSchema.index({ hospitalId: 1, agentName: 1, createdAt: -1 });
aiUsageLogSchema.index({ hospitalId: 1, provider: 1, model: 1, createdAt: -1 });

module.exports = mongoose.model('AiUsageLog', aiUsageLogSchema);