// src/modules/automation/agentRegistry.model.js
const mongoose = require('mongoose');

const agentRegistrySchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        name: { type: String, required: true },              // 'appointment_agent'
        displayName: String,
        description: String,
        category: {
            type: String,
            enum: ['appointment','patient_support','inventory','billing','laboratory','operations','general'],
            default: 'general',
        },
        // Where the Python service exposes this agent. Workflow's agent node calls it here.
        endpoint: { type: String, required: true },           // 'http://ai:8000/agents/appointment'
        // Which tools this agent may call (validated by agentTool registry)
        allowedTools: [String],
        // Which roles may invoke this agent — checked at workflow publish & runtime
        allowedRoles: [String],
        // LLM configuration (advisory; agent decides its own model)
        llm: {
            provider: { type: String, enum: ['gemini','openai','ollama','stub'], default: 'stub' },
            model: String,
            temperature: { type: Number, min: 0, max: 2, default: 0.2 },
            maxTokens: { type: Number, default: 1000 },
        },
        // Default prompt template. Version tracked separately (Phase 9).
        defaultPrompt: String,
        // Whether a human must approve before the workflow continues past this agent
        requiresApprovalByDefault: { type: Boolean, default: true },
        // Token/cost cap per invocation (Phase 9 will enforce)
        maxTokensPerInvocation: { type: Number, default: 2000 },
        enabled: { type: Boolean, default: true, index: true },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

agentRegistrySchema.index({ hospitalId: 1, name: 1 }, { unique: true });
agentRegistrySchema.index({ hospitalId: 1, enabled: 1, category: 1 });

module.exports = mongoose.model('AgentRegistry', agentRegistrySchema);