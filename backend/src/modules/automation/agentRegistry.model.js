// src/modules/automation/agentRegistry.model.js
const mongoose = require('mongoose');

const agentRegistrySchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        name: { type: String, required: true },          // 'appointment_agent', 'inventory_agent'
        displayName: String,
        description: String,
        endpoint: String,                                 // URL on AI service — e.g. 'http://ai:8000/agents/appointment'
        allowedTools: [String],                           // tool names this agent may call
        defaultPrompt: String,
        enabled: { type: Boolean, default: true },
    },
    { timestamps: true }
);

agentRegistrySchema.index({ hospitalId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('AgentRegistry', agentRegistrySchema);