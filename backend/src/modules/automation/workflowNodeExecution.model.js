
const mongoose = require('mongoose');

const workflowNodeExecutionSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        executionId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowExecution', required: true, index: true },
        nodeId: { type: String, required: true },
        nodeType: { type: String, required: true },
        status: {
            type: String,
            enum: ['pending','running','succeeded','failed','skipped'],
            default: 'pending',
            index: true,
        },
        input: Object,
        output: Object,
        error: String,
        startedAt: Date,
        completedAt: Date,
        durationMs: Number,
    },
    { timestamps: true }
);

workflowNodeExecutionSchema.index({ executionId: 1, startedAt: 1 });

module.exports = mongoose.model('WorkflowNodeExecution', workflowNodeExecutionSchema);