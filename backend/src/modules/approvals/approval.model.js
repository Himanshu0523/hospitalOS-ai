// src/modules/approvals/approval.model.js
const mongoose = require('mongoose');

const approvalSchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
    action: { type: String, required: true },                    // 'invoice.refund', 'agent.invoke.appointment_agent'
    resourceType: { type: String, required: true },
    resourceId: { type: mongoose.Schema.Types.ObjectId, required: true },
    payload: { type: Object, required: true },

    // Requester
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    requestedByRoles: [String],
    reason: { type: String, maxlength: 1000 },

    // Routing
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },     // specific approver
    requiredRoles: [String],                                                            // any role in this list can approve
    escalationChain: [{
      level: { type: Number, required: true },        // 1, 2, 3...
      assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      role: String,
      escalateAfterMinutes: Number,                    // time before auto-escalating
      escalatedAt: Date,
    }],
    currentLevel: { type: Number, default: 1 },        // which level is active
    escalatedAt: Date,

    // Expiry
    expiresAt: { type: Date, index: true },            // auto-reject if not decided by this time
    expiredAt: Date,

    // Delegation (approver can hand off to another user)
    delegatedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    delegatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    delegatedAt: Date,
    delegatedReason: String,

    // Decision
    status: {
      type: String,
      enum: ['pending','approved','rejected','executed','failed','expired','cancelled','escalated'],
      default: 'pending',
      index: true,
    },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    decidedAt: Date,
    decisionNote: { type: String, maxlength: 1000 },
    executedAt: Date,
    executionError: String,

    // Audit trail — every state change recorded
    history: [{
      at: { type: Date, default: Date.now },
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      event: String,                                   // 'created','escalated','delegated','approved','rejected','executed','expired','revalidated','cancelled'
      note: String,
      metadata: Object,
    }],
  },
  { timestamps: true }
);

approvalSchema.index({ hospitalId: 1, status: 1, createdAt: -1 });
approvalSchema.index({ hospitalId: 1, assignedTo: 1, status: 1 });
approvalSchema.index({ hospitalId: 1, 'requiredRoles': 1, status: 1 });
approvalSchema.index({ status: 1, expiresAt: 1 });       // for the expiry scan

module.exports = mongoose.model('Approval', approvalSchema);