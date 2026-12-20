const mongoose = require('mongoose');

const agentRegistrySchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
    name: { type: String, required: true, trim: true },      // 'appointment_agent'
    displayName: { type: String, required: true },
    description: { type: String, maxlength: 1000 },

    // Where the agent runs
    endpoint: { type: String, required: true },               // 'http://ai:8000/agents/appointment'
    method: { type: String, enum: ['POST','GET'], default: 'POST' },

    // LLM config
    provider: { type: String, enum: ['gemini','openai','ollama','none'], default: 'none' },
    model: { type: String },                                  // 'gemini-1.5-pro' / 'gpt-4o-mini'
    temperature: { type: Number, min: 0, max: 2, default: 0.2 },
    maxTokens: { type: Number, default: 2000 },
    systemPrompt: { type: String, maxlength: 8000 },

    // Capabilities
    allowedTools: [{ type: String }],                         // tool names
    inputSchema: Object,                                      // optional JSON schema for validation
    outputSchema: Object,

    // Policy
    allowedRoles: [{ type: String }],                         // roles permitted to invoke
    requiresApproval: { type: Boolean, default: true },       // must any workflow invocation pause for approval?
    maxRunsPerDay: { type: Number, default: 1000 },

    enabled: { type: Boolean, default: true, index: true },
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

agentRegistrySchema.index({ hospitalId: 1, name: 1 }, { unique: true });
agentRegistrySchema.index({ hospitalId: 1, enabled: 1 });

module.exports = mongoose.model('AgentRegistry', agentRegistrySchema);