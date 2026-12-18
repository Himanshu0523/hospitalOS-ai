// Deterministic local provider — used in tests and dev when no API key is set.
// Returns a structured placeholder response that the agent can handle.
const { LLMProvider } = require('./llmProvider.interface');

class StubProvider extends LLMProvider {
    async complete({ system, messages, model }) {
        const lastUserMsg = [...messages].reverse().find(m => m.role === 'user')?.content || '';
        const text = JSON.stringify({
            stub: true,
            model: model || 'stub-model',
            echo: lastUserMsg.slice(0, 200),
            note: 'This is a deterministic stub response. Set an LLM API key to enable real generation.',
        });
        return {
            text,
            usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
        };
    }
    async healthCheck() { return { ok: true, provider: 'stub' }; }
}

module.exports = { StubProvider };