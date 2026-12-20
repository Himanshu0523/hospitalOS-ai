
const axios = require('axios');
const { LLMProvider } = require('./provider.interface');

// Pricing (per 1M tokens, approximate — update as of your billing tier)
const PRICING = {
  'gemini-1.5-pro':  { in: 1.25, out: 5.00 },
  'gemini-1.5-flash': { in: 0.075, out: 0.30 },
  'gemini-2.0-flash': { in: 0.10, out: 0.40 },
};

class GeminiProvider extends LLMProvider {
  async complete(messages, options = {}) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('GEMINI_API_KEY not configured');

    const model = options.model || this.config.model || 'gemini-1.5-flash';
    const temperature = options.temperature ?? this.config.temperature ?? 0.2;
    const maxTokens = options.maxTokens || this.config.maxTokens || 2000;

    // Gemini chat format
    const contents = messages
      .filter(m => m.role !== 'system')
      .map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    const systemInstruction = messages.find(m => m.role === 'system');

    const body = {
      contents,
      generationConfig: { temperature, maxOutputTokens: maxTokens },
    };
    if (systemInstruction) {
      body.systemInstruction = { parts: [{ text: systemInstruction.content }] };
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const resp = await axios.post(url, body, { timeout: 30000 });
    const data = resp.data;

    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const usageMeta = data?.usageMetadata || {};
    const promptTokens = usageMeta.promptTokenCount || 0;
    const completionTokens = usageMeta.candidatesTokenCount || 0;
    const totalTokens = promptTokens + completionTokens;
    const pricing = PRICING[model] || { in: 0, out: 0 };
    const estimatedCostUsd = (promptTokens * pricing.in + completionTokens * pricing.out) / 1e6;

    return {
      content: text,
      usage: { promptTokens, completionTokens, totalTokens, estimatedCostUsd },
    };
  }
}

module.exports = { GeminiProvider };