const mongoose = require('mongoose');

const conversationMessageSchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    role: { type: String, enum: ['system','user','assistant','tool'], required: true },
    content: { type: String, required: true },
    // For assistant messages — which agent produced it
    agentName: String,
    // For tool messages — the tool name + result
    toolName: String,
    toolCallId: String,
    toolResult: Object,
    // Token accounting
    tokens: { prompt: Number, completion: Number, total: Number },
    // Metadata
    meta: Object,
    // Was the content redacted (PHI)?
    redacted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

conversationMessageSchema.index({ conversationId: 1, createdAt: 1 });
conversationMessageSchema.index({ hospitalId: 1, createdAt: -1 });

module.exports = mongoose.model('ConversationMessage', conversationMessageSchema);