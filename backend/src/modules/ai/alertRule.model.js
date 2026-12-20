
const mongoose = require('mongoose');

const alertRuleSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        name: { type: String, required: true },
        metric: {
            type: String,
            enum: ['agent_failure_rate','agent_cost_daily','workflow_failure_count','agent_latency_p95','eval_low_score'],
            required: true,
        },
        windowMinutes: { type: Number, default: 60 },
        threshold: { type: Number, required: true },
        comparator: { type: String, enum: ['gt','lt','gte','lte'], default: 'gt' },
        agentName: String,                       // optional scope
        workflowId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workflow' },
        channels: [{ type: String, enum: ['in_app','email','webhook'] }],
        webhookUrl: String,
        enabled: { type: Boolean, default: true },
        // Cooldown — don't fire more often than this
        cooldownMinutes: { type: Number, default: 30 },
        lastFiredAt: Date,
    },
    { timestamps: true }
);

alertRuleSchema.index({ hospitalId: 1, enabled: 1 });

module.exports = mongoose.model('AlertRule', alertRuleSchema);