// src/modules/automation/llm/openai.provider.js
// OpenAI Chat Completions via REST. Set OPENAI_API_KEY.
const axios = require('axios');
const { LLMProvider } = require('./llmProvider.interface');

class OpenAIProvider extends LLMProvider {
  constructor() {
    super();
    this.apiKey = process.env.OPENAI_API_KEY;
    this.baseUrl = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
  }

  async complete({ system, messages, model, temperature = 0.2, maxTokens = 1000 }) {
    if (!this.apiKey) throw new Error('OPENAI_API_KEY not set');
    const modelId = model || 'gpt-4o-mini';

    const chat = [];
    if (system) chat.push({ role: 'system', content: system });
    for (const m of messages) chat.push({ role: m.role, content: m.content });

    const resp = await axios.post(
      `${this.baseUrl}/chat/completions`,
      { model: modelId, messages: chat, temperature, max_tokens: maxTokens },
      { headers: { Authorization: `Bearer ${this.apiKey}` }, timeout: 30000 }
    );

    const text = resp.data?.choices?.[0]?.message?.content || '';
    const usage = resp.data?.usage || {};

    return {
      text,
      usage: {
        promptTokens: usage.prompt_tokens || 0,
        completionTokens: usage.completion_tokens || 0,
        totalTokens: usage.total_tokens || 0,
      },
    };
  }

  async healthCheck() {
    try {
      if (!this.apiKey) return { ok: false, reason: 'no_api_key' };
      await axios.get(`${this.baseUrl}/models`, { headers: { Authorization: `Bearer ${this.apiKey}` }, timeout: 5000 });
      return { ok: true, provider: 'openai' };
    } catch (e) {
      return { ok: false, reason: e.message };
    }
  }
}

module.exports = { OpenAIProvider };