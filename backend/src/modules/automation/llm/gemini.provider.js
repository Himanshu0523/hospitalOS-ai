// Google Gemini API via REST. Set GEMINI_API_KEY in env.
// Model default: gemini-2.0-flash-exp (or any model id you configure).
const axios = require('axios');
const { LLMProvider } = require('./llmProvider.interface');
const logger = require('../../../config/logger');

class GeminiProvider extends LLMProvider {
  constructor() {
    super();
    this.apiKey = process.env.GEMINI_API_KEY;
    this.baseUrl = process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta';
  }

  async complete({ system, messages, model, temperature = 0.2, maxTokens = 1000 }) {
    if (!this.apiKey) throw new Error('GEMINI_API_KEY not set');
    const modelId = model || 'gemini-2.0-flash-exp';

    // Gemini expects roles 'user' and 'model' (not 'assistant').
    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const body = {
      systemInstruction: system ? { parts: [{ text: system }] } : undefined,
      contents,
      generationConfig: {
        temperature,
        maxOutputTokens: maxTokens,
      },
    };

    const url = `${this.baseUrl}/models/${modelId}:generateContent?key=${this.apiKey}`;
    const resp = await axios.post(url, body, { timeout: 30000 });

    const text = resp.data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
    const usage = resp.data?.usageMetadata || {};

    return {
      text,
      usage: {
        promptTokens: usage.promptTokenCount || 0,
        completionTokens: usage.candidatesTokenCount || 0,
        totalTokens: usage.totalTokenCount || 0,
      },
    };
  }

  async healthCheck() {
    try {
      if (!this.apiKey) return { ok: false, reason: 'no_api_key' };
      // Cheap check — list models
      await axios.get(`${this.baseUrl}/models?key=${this.apiKey}`, { timeout: 5000 });
      return { ok: true, provider: 'gemini' };
    } catch (e) {
      logger.warn({ err: e.message }, 'gemini health check failed');
      return { ok: false, reason: e.message };
    }
  }
}

module.exports = { GeminiProvider };