
const mongoose = require('mongoose');

const agentToolSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, unique: true },      // 'send_notification', 'check_doctor_availability'
        displayName: String,
        description: String,
        kind: {
        type: String,
        enum: ['node_internal', 'node_api', 'ai_service'],      // where the tool executes
        default: 'node_internal',
        },
        // For 'node_internal': handler key in node type registry
        // For 'node_api': http path + method on Node API
        // For 'ai_service': endpoint on Python service
        config: Object,
        requiredPermissions: [String],                             // RBAC permissions the actor must have
        requiresApproval: { type: Boolean, default: false },
        rateLimitPerMinute: { type: Number, default: 60 },
        enabled: { type: Boolean, default: true },
        allowedRoles: [String],                                   // roles allowed to call this tool
        inputSchema: Object,                                      // JSON schema for validation
        outputSchema: Object,                                     // JSON schema for the response
        requiredPermission: String,                               // e.g. 'patient:read'
    },
    { timestamps: true }
);

module.exports = mongoose.model('AgentTool', agentToolSchema);