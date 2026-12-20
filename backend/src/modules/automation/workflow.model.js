const mongoose = require('mongoose');

const workflowNodeSchema = new mongoose.Schema(
    {
        id: { type: String, required: true },
        type: {
            type: String,
            required: true,
            enum: ['trigger','validate','condition','tool','approval','notify','loop','delay','agent','integration']
        },
        config: { type: Object, default: {} },
        // Execution policy (all optional — defaults from executor)
        retry: {
            maxAttempts: { type: Number, default: 1 }, // 1 = no retry
            backoffMs: { type: Number, default: 1000 },
            backoffType: { type: String, enum: ['fixed', 'exponential'], default: 'exponential' },
            retryOn: [String], // error message substrings (empty = all)
        },
        timeoutMs: { type: Number, default: 60000 }, // kill handler after N ms
    },
    { _id: false }
);

const workflowEdgeSchema = new mongoose.Schema(
    {
        from: { type: String, required: true },
        to: { type: String, required: true },
        // For condition nodes, label the outgoing edge:
        // from the condition node → 'true' or 'false'
        branch: { type: String, enum: ['true', 'false', null], default: null },
    },
    { _id: false }
);

const workflowSchema = new mongoose.Schema(
    {
        hospitalId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Hospital',
        required: true,
        index: true,
        },
        name: { type: String, required: true, trim: true, maxlength: 120 },
        description: { type: String, maxlength: 1000 },
        trigger: {
            type: {
                type: String,
                enum: ['event', 'manual', 'scheduled', 'webhook', 'condition'],
                default: 'manual',
            },
            // event
            event: String,
            // scheduled
            cron: String, // e.g. '0 8 * * *'
            timezone: { type: String, default: 'Asia/Kolkata' },
            // webhook
            webhookPath: String, // e.g. 'payment-confirmed'
            webhookSecret: String, // HMAC signing secret (client-provided)

            // condition
            condition: {
                event: String, // which event to subscribe to
                field: String, // context path e.g. 'context.quantity'
                op: {
                type: String,
                enum: ['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'contains', 'exists'],
                },
                value: mongoose.Schema.Types.Mixed,
            },
        },
        nodes: { type: [workflowNodeSchema], validate: (v) => v.length > 0 },
        edges: { type: [workflowEdgeSchema], default: [] },
        version: { type: Number, default: 1 },
        status: {
            type: String,
            enum: ['draft', 'active', 'inactive'],
            default: 'draft',
            index: true,
        },
        publishedAt: Date,
        publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

workflowSchema.index({ hospitalId: 1, status: 1 });
workflowSchema.index({ hospitalId: 1, name: 1 }, { unique: true });
workflowSchema.index({ hospitalId: 1, 'trigger.event': 1, status: 1 });

module.exports = mongoose.model('Workflow', workflowSchema);