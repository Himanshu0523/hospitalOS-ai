
const axios = require('axios');
const { LLMProvider } = require('./provider.interface');

const PRICING = {
  'gpt-4o':          { in: 2.50, out: 10.00 },
  'gpt-4o-mini':     { in: 0.15, out: 0.60 },
  'gpt-4-turbo':     { in: 10.00, out: 30.00 },
  'gpt-3.5-turbo':   { in: 0.50, out: 1.50 },
};

class OpenAIProvider extends LLMProvider {
  async complete(messages, options = {}) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error('OPENAI_API_KEY not configured');

    const model = options.model || this.config.model || 'gpt-4o-mini';
    const temperature = options.temperature ?? this.config.temperature ?? 0.2;
    const maxTokens = options.maxTokens || this.config.maxTokens || 2000;

    const resp = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      { model, messages, temperature, max_tokens: maxTokens },
      { headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, timeout: 30000 }
    );

    const choice = resp.data?.choices?.[0];
    const usage = resp.data?.usage || {};
    const promptTokens = usage.prompt_tokens || 0;
    const completionTokens = usage.completion_tokens || 0;
    const totalTokens = usage.total_tokens || 0;
    const pricing = PRICING[model] || { in: 0, out: 0 };
    const estimatedCostUsd = (promptTokens * pricing.in + completionTokens * pricing.out) / 1e6;

    return {
      content: choice?.message?.content || '',
      usage: { promptTokens, completionTokens, totalTokens, estimatedCostUsd },
    };
  }
}

module.exports = { OpenAIProvider };