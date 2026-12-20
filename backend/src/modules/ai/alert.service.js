// src/modules/ai/alert.service.js
const axios = require('axios');
const AlertRule = require('./alertRule.model');
const AiUsageLog = require('./aiUsageLog.model');
const AgentRun = require('./agentRun.model');
const WorkflowExecution = require('../automation/workflowExecution.model');
const notificationService = require('../notifications/notification.service');
const logger = require('../../config/logger');

async function computeMetric(rule) {
  const windowStart = new Date(Date.now() - rule.windowMinutes * 60 * 1000);

  if (rule.metric === 'agent_failure_rate') {
    const q = { hospitalId: rule.hospitalId, createdAt: { $gte: windowStart } };
    if (rule.agentName) q.agentName = rule.agentName;
    const [total, failed] = await Promise.all([
      AgentRun.countDocuments(q),
      AgentRun.countDocuments({ ...q, status: 'failed' }),
    ]);
    return total === 0 ? 0 : (failed / total) * 100;
  }

  if (rule.metric === 'agent_cost_daily') {
    const dayStart = new Date(); dayStart.setHours(0,0,0,0);
    const q = { hospitalId: rule.hospitalId, createdAt: { $gte: dayStart } };
    if (rule.agentName) q.agentName = rule.agentName;
    const agg = await AiUsageLog.aggregate([
      { $match: q },
      { $group: { _id: null, cost: { $sum: '$estimatedCostUsd' } } },
    ]);
    return agg[0]?.cost || 0;
  }

  if (rule.metric === 'workflow_failure_count') {
    const q = { hospitalId: rule.hospitalId, status: 'failed', createdAt: { $gte: windowStart } };
    if (rule.workflowId) q.workflowId = rule.workflowId;
    return WorkflowExecution.countDocuments(q);
  }

  if (rule.metric === 'agent_latency_p95') {
    const q = { hospitalId: rule.hospitalId, status: 'success', createdAt: { $gte: windowStart } };
    if (rule.agentName) q.agentName = rule.agentName;
    const samples = await AgentRun.find(q).select('durationMs').lean();
    if (!samples.length) return 0;
    const sorted = samples.map(s => s.durationMs || 0).sort((a, b) => a - b);
    const p95 = sorted[Math.floor(sorted.length * 0.95)] || sorted[sorted.length - 1];
    return p95;
  }

  return 0;
}

function compare(value, rule) {
  switch (rule.comparator) {
    case 'gt':  return value > rule.threshold;
    case 'lt':  return value < rule.threshold;
    case 'gte': return value >= rule.threshold;
    case 'lte': return value <= rule.threshold;
    default:    return false;
  }
}

async function fireAlert(rule, value) {
  const now = new Date();
  if (rule.lastFiredAt && (now - rule.lastFiredAt) < rule.cooldownMinutes * 60 * 1000) {
    return { skipped: 'cooldown' };
  }

  const title = `Alert: ${rule.name}`;
  const body = `Metric "${rule.metric}" = ${value} (threshold ${rule.threshold}, window ${rule.windowMinutes}min)`;

  for (const channel of rule.channels || ['in_app']) {
    if (channel === 'in_app') {
      await notificationService.create({
        hospitalId: rule.hospitalId,
        type: 'alert.fired',
        title,
        body,
        data: { ruleId: rule._id.toString(), metric: rule.metric, value },
        priority: 'high',
        channel: 'in_app',
      }).catch(() => {});
    }
    if (channel === 'webhook' && rule.webhookUrl) {
      await axios.post(rule.webhookUrl, { ruleId: rule._id, name: rule.name, metric: rule.metric, value, threshold: rule.threshold, firedAt: now }, { timeout: 10000 }).catch((e) => {
        logger.warn({ err: e.message }, 'alert webhook failed');
      });
    }
  }

  rule.lastFiredAt = now;
  await rule.save();
  logger.warn({ ruleId: rule._id, ruleName: rule.name, metric: rule.metric, value }, 'alert fired');
  return { fired: true, value };
}

async function evaluateAll() {
  const rules = await AlertRule.find({ enabled: true }).lean();
  let fired = 0;
  for (const r of rules) {
    try {
      const value = await computeMetric(r);
      if (compare(value, r)) {
        const res = await fireAlert(await AlertRule.findById(r._id), value);
        if (res?.fired) fired++;
      }
    } catch (e) {
      logger.error({ err: e.message, ruleId: r._id }, 'alert rule eval failed');
    }
  }
  return { rules: rules.length, fired };
}

module.exports = { evaluateAll, computeMetric, compare };