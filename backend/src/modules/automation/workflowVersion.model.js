
// Immutable snapshot of a published workflow. Executions reference the version
// that was active when they started — so a live workflow edit can't break a
// running execution.
const mongoose = require('mongoose');

const workflowVersionSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        workflowId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workflow', required: true, index: true },
        version: { type: Number, required: true },
        snapshot: {
            name: String,
            description: String,
            trigger: Object,
            nodes: [Object],
            edges: [Object],
        },
        publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        publishedAt: { type: Date, default: Date.now },
    },
    { timestamps: true }
);

workflowVersionSchema.index({ workflowId: 1, version: 1 }, { unique: true });

module.exports = mongoose.model('WorkflowVersion', workflowVersionSchema);