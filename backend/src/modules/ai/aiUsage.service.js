
const AiUsageLog = require('./aiUsageLog.model');

async function record(entry) {
  return AiUsageLog.create(entry);
}

// Aggregate — totals by day for a hospital
async function totalsByDay(hospitalId, { from, to, agentName, provider } = {}) {
  const match = { hospitalId };
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) match.createdAt.$lte = new Date(to);
  }
  if (agentName) match.agentName = agentName;
  if (provider) match.provider = provider;

  return AiUsageLog.aggregate([
    { $match: match },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        calls: { $sum: 1 },
        promptTokens: { $sum: '$promptTokens' },
        completionTokens: { $sum: '$completionTokens' },
        totalTokens: { $sum: '$totalTokens' },
        costUsd: { $sum: '$estimatedCostUsd' },
        failedCalls: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
      },
    },
    { $sort: { _id: 1 } },
  ]);
}

async function totalsByAgent(hospitalId, { from, to } = {}) {
  const match = { hospitalId };
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) match.createdAt.$lte = new Date(to);
  }
  return AiUsageLog.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$agentName',
        calls: { $sum: 1 },
        totalTokens: { $sum: '$totalTokens' },
        costUsd: { $sum: '$estimatedCostUsd' },
        failedCalls: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
        avgLatencyMs: { $avg: '$latencyMs' },
      },
    },
    { $sort: { costUsd: -1 } },
  ]);
}

async function totalsByModel(hospitalId, { from, to } = {}) {
  const match = { hospitalId };
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) match.createdAt.$lte = new Date(to);
  }
  return AiUsageLog.aggregate([
    { $match: match },
    {
      $group: {
        _id: { provider: '$provider', model: '$model' },
        calls: { $sum: 1 },
        totalTokens: { $sum: '$totalTokens' },
        costUsd: { $sum: '$estimatedCostUsd' },
      },
    },
    { $sort: { costUsd: -1 } },
  ]);
}

async function recent(hospitalId, { limit = 50 } = {}) {
  return AiUsageLog.find({ hospitalId }).sort({ createdAt: -1 }).limit(limit).lean();
}

async function summary(hospitalId, { from, to } = {}) {
  const match = { hospitalId };
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) match.createdAt.$lte = new Date(to);
  }
  const [agg] = await AiUsageLog.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        calls: { $sum: 1 },
        totalTokens: { $sum: '$totalTokens' },
        costUsd: { $sum: '$estimatedCostUsd' },
        failedCalls: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
        avgLatencyMs: { $avg: '$latencyMs' },
      },
    },
  ]);
  return agg || { calls: 0, totalTokens: 0, costUsd: 0, failedCalls: 0, avgLatencyMs: 0 };
}

module.exports = { record, totalsByDay, totalsByAgent, totalsByModel, recent, summary };