
const axios = require('axios');
const { LLMProvider } = require('./provider.interface');

class OllamaProvider extends LLMProvider {
    async complete(messages, options = {}) {
        const baseUrl = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
        const model = options.model || this.config.model || 'llama3.1';
        const temperature = options.temperature ?? this.config.temperature ?? 0.2;
        const maxTokens = options.maxTokens || this.config.maxTokens || 2000;

        const resp = await axios.post(
            `${baseUrl}/api/chat`,
            { model, messages, stream: false, options: { temperature, num_predict: maxTokens } },
            { timeout: 60000 }
        );
        const content = resp.data?.message?.content || '';
        // Ollama doesn't report token usage consistently — estimate
        const promptTokens = messages.reduce((s, m) => s + Math.ceil((m.content?.length || 0) / 4), 0);
        const completionTokens = Math.ceil(content.length / 4);
        return {
            content,
            usage: { promptTokens, completionTokens, totalTokens: promptTokens + completionTokens, estimatedCostUsd: 0 },
        };
    }
}

module.exports = { OllamaProvider };