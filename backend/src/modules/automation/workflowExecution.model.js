const mongoose = require('mongoose');

const workflowExecutionSchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
    workflowId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workflow', required: true, index: true },
    workflowVersion: { type: Number, required: true },
    trigger: {
      type: { type: String }, // 'event' | 'manual' | 'scheduled' | 'webhook' | 'condition'
      event: String,
      eventId: String,        // outbox _id (for dedup)
      source: String,         // 'outbox' | 'manual' | 'scheduler' | 'webhook'
    },
    input: { type: Object, default: {} },
    // Statuses: add 'waiting_delay' and 'cancelling' for graceful cancel
    status: {
      type: String,
      enum: [
        'running',
        'waiting_approval',
        'waiting_delay',
        'cancelling',
        'completed',
        'failed',
        'rejected',
        'cancelled',
      ],
      default: 'running',
      index: true,
    },
    currentNodeId: String, // where execution paused
    approvalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Approval' },
    // Track parallel branches — one entry per forked branch
    branches: [
      {
        branchId: String,
        status: { type: String, enum: ['running', 'completed', 'failed'], default: 'running' },
        currentNodeId: String,
        context: Object,
        startedAt: Date,
        completedAt: Date,
      },
    ],
    // Loop iteration state (when paused inside a loop)
    loopState: {
      nodeId: String, // which loop node
      iteration: Number,
      maxIterations: Number,
      items: [Object], // remaining items snapshot
    },
    output: Object,
    error: String,
    startedAt: { type: Date, default: Date.now },
    completedAt: Date,
    durationMs: Number,
    triggeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// Idempotency: at most one execution per (workflowId, trigger event)
workflowExecutionSchema.index(
  { hospitalId: 1, workflowId: 1, 'trigger.eventId': 1 },
  { unique: true, partialFilterExpression: { 'trigger.eventId': { $exists: true } } }
);
workflowExecutionSchema.index({ hospitalId: 1, workflowId: 1, createdAt: -1 });
workflowExecutionSchema.index({ hospitalId: 1, status: 1 });

module.exports = mongoose.model('WorkflowExecution', workflowExecutionSchema);