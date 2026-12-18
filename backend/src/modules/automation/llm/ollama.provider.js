// Local Ollama — no API key. Set OLLAMA_BASE_URL (default: http://127.0.0.1:11434).
const axios = require('axios');
const { LLMProvider } = require('./llmProvider.interface');

class OllamaProvider extends LLMProvider {
  constructor() {
    super();
    this.baseUrl = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
  }

  async complete({ system, messages, model, temperature = 0.2 }) {
    const modelId = model || 'llama3.1:8b';
    const chat = [];
    if (system) chat.push({ role: 'system', content: system });
    for (const m of messages) chat.push({ role: m.role, content: m.content });

    const resp = await axios.post(
      `${this.baseUrl}/api/chat`,
      { model: modelId, messages: chat, stream: false, options: { temperature } },
      { timeout: 60000 }
    );

    const text = resp.data?.message?.content || '';
    return {
      text,
      usage: {
        promptTokens: resp.data?.prompt_eval_count || 0,
        completionTokens: resp.data?.eval_count || 0,
        totalTokens: (resp.data?.prompt_eval_count || 0) + (resp.data?.eval_count || 0),
      },
    };
  }

  async healthCheck() {
    try {
      await axios.get(`${this.baseUrl}/api/tags`, { timeout: 3000 });
      return { ok: true, provider: 'ollama' };
    } catch (e) {
      return { ok: false, reason: e.message };
    }
  }
}

module.exports = { OllamaProvider };