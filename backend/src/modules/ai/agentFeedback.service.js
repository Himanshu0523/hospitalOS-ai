// src/modules/ai/agentFeedback.service.js
const AgentFeedback = require('./agentFeedback.model');

async function submit(hospitalId, userId, data) {
  const sentiment = data.rating >= 4 ? 'positive' : data.rating <= 2 ? 'negative' : 'neutral';
  return AgentFeedback.create({ ...data, hospitalId, userId, sentiment });
}

async function list(hospitalId, { agentName, page = 1, limit = 20 } = {}) {
  const q = { hospitalId };
  if (agentName) q.agentName = agentName;
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    AgentFeedback.find(q).sort({ createdAt: -1 }).skip(skip).limit(limit)
      .populate('userId', 'name email').lean(),
    AgentFeedback.countDocuments(q),
  ]);
  return { items, total, page, limit };
}

async function summaryByAgent(hospitalId) {
  return AgentFeedback.aggregate([
    { $match: { hospitalId } },
    {
      $group: {
        _id: '$agentName',
        count: { $sum: 1 },
        avgRating: { $avg: '$rating' },
        positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'positive'] }, 1, 0] } },
        negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'negative'] }, 1, 0] } },
      },
    },
    { $sort: { avgRating: -1 } },
  ]);
}

module.exports = { submit, list, summaryByAgent };