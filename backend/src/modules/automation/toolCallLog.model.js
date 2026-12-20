// Every tool invocation gets a row. Used for audit, rate limiting, and analytics.
const mongoose = require('mongoose');

const toolCallLogSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        toolName: { type: String, required: true, index: true },
        actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
        actorRole: [String],
        agentName: String,                                // which agent called it
        workflowExecutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowExecution', index: true },
        workflowNodeId: String,

        input: Object,                                    // sanitized
        output: Object,
        status: { type: String, enum: ['success','failed','denied','rate_limited'], default: 'success', index: true },
        error: String,
        durationMs: Number,

        // For rate-limit counting
        calledAt: { type: Date, default: Date.now, index: true },
    },
    { timestamps: true }
);

toolCallLogSchema.index({ hospitalId: 1, toolName: 1, calledAt: -1 });
toolCallLogSchema.index({ hospitalId: 1, actorId: 1, calledAt: -1 });
toolCallLogSchema.index({ hospitalId: 1, status: 1, calledAt: -1 });

module.exports = mongoose.model('ToolCallLog', toolCallLogSchema);