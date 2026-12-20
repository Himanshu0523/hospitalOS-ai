
// Determines who should approve a given action, based on routing rules.
// Rule lookup order:
//   1. Exact hospital-specific rule for action
//   2. Wildcard rule for resourceType
//   3. Default rule (hospital_admin)
// Rules are stored in `approval_routing_rules` collection.

const mongoose = require('mongoose');

const routingRuleSchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', index: true },  // null = global
    action: String,                       // exact or 'refund.*' style (prefix match)
    requiredRoles: [String],
    assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    escalationChain: [{
      level: Number,
      assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      role: String,
      escalateAfterMinutes: Number,
    }],
    expiresInMinutes: { type: Number, default: 4320 },   // 3 days default
    priority: { type: Number, default: 100 },            // lower = higher priority
    enabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

routingRuleSchema.index({ hospitalId: 1, action: 1, priority: 1 });

const ApprovalRoutingRule = mongoose.models.ApprovalRoutingRule ||
  mongoose.model('ApprovalRoutingRule', routingRuleSchema);

async function findRule(hospitalId, action) {
  // Try exact match, then prefix matches
  const rules = await ApprovalRoutingRule.find({
    hospitalId: { $in: [hospitalId, null] },
    enabled: true,
  }).sort({ priority: 1 }).lean();

  // exact
  let match = rules.find(r => r.action === action);
  if (match) return match;

  // prefix wildcard: 'invoice.*' matches 'invoice.refund'
  match = rules.find(r => r.action?.endsWith('.*') && action.startsWith(r.action.slice(0, -1)));
  if (match) return match;

  // fallback — hospital_admin role
  return {
    requiredRoles: ['hospital_admin', 'super_admin'],
    expiresInMinutes: 4320,
    priority: 999,
  };
}

async function resolveApprovers(hospitalId, action, rulesOverride) {
  const rule = rulesOverride || await findRule(hospitalId, action);
  return {
    requiredRoles: rule.requiredRoles || [],
    assigneeId: rule.assigneeId || null,
    escalationChain: rule.escalationChain || [],
    expiresInMinutes: rule.expiresInMinutes || 4320,
  };
}

module.exports = { ApprovalRoutingRule, findRule, resolveApprovers };