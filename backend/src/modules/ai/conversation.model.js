
// One conversation session. Groups messages for a single user + agent + channel.
const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        agentName: { type: String, required: true, index: true },   // 'appointment_agent'
        title: String,                                              // optional — auto-derived from first message
        status: { type: String, enum: ['active','archived','deleted'], default: 'active', index: true },

        // Metadata for filtering / retention
        channel: { type: String, enum: ['web','api','workflow','agent'], default: 'agent' },
        workflowExecutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowExecution' },

        // Statistics
        messageCount: { type: Number, default: 0 },
        lastMessageAt: Date,
        totalTokens: { type: Number, default: 0 },
        estimatedCostUsd: { type: Number, default: 0 },

        // TTL — auto-delete after inactivity
        expiresAt: { type: Date, index: { expires: 0 } },     // TTL index
    },
    { timestamps: true }
);

conversationSchema.index({ hospitalId: 1, userId: 1, agentName: 1, createdAt: -1 });
conversationSchema.index({ hospitalId: 1, status: 1, lastMessageAt: -1 });

module.exports = mongoose.model('Conversation', conversationSchema);