
const mongoose = require('mongoose');

const agentFeedbackSchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
    agentRunId: { type: mongoose.Schema.Types.ObjectId, ref: 'AgentRun', index: true },
    agentName: { type: String, index: true },
    conversationMessageId: { type: mongoose.Schema.Types.ObjectId, ref: 'ConversationMessage' },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    sentiment: { type: String, enum: ['positive','neutral','negative'], default: 'neutral' },
    category: { type: String, enum: ['accuracy','helpfulness','speed','safety','other'], default: 'other' },
    comment: String,
  },
  { timestamps: true }
);

agentFeedbackSchema.index({ hospitalId: 1, agentName: 1, createdAt: -1 });

module.exports = mongoose.model('AgentFeedback', agentFeedbackSchema);