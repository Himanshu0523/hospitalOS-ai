
// Fast-lookup mapping: event name → workflow. Populated when a workflow
// is published, cleared when deactivated.
const mongoose = require('mongoose');

const workflowTriggerSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        event: { type: String, required: true, index: true },      // e.g. 'appointment.created'
        workflowId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workflow', required: true },
        workflowVersion: { type: Number, required: true },
        active: { type: Boolean, default: true, index: true },
    },
    { timestamps: true }
);

workflowTriggerSchema.index({ hospitalId: 1, event: 1, active: 1 });
workflowTriggerSchema.index({ workflowId: 1 }, { unique: true });

module.exports = mongoose.model('WorkflowTrigger', workflowTriggerSchema);