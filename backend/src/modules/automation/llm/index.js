
const { StubProvider } = require('./stub.provider');
const { GeminiProvider } = require('./gemini.provider');
const { OpenAIProvider } = require('./openai.provider');
const { OllamaProvider } = require('./ollama.provider');

const PROVIDERS = {
  stub: StubProvider,
  gemini: GeminiProvider,
  openai: OpenAIProvider,
  ollama: OllamaProvider,
};

let cached = null;
let cachedProviderName = null;

function resolveProvider(name) {
    const providerName = name || process.env.LLM_PROVIDER || 'stub';
    if (cached && cachedProviderName === providerName) return cached;
    const Ctor = PROVIDERS[providerName];
    if (!Ctor) throw new Error(`Unknown LLM provider: ${providerName}`);
    cached = new Ctor();
    cachedProviderName = providerName;
    return cached;
}

async function healthCheckAll() {
    const results = {};
    for (const [name, Ctor] of Object.entries(PROVIDERS)) {
        try {
            const p = new Ctor();
            results[name] = await p.healthCheck();
        } catch (e) {
            results[name] = { ok: false, reason: e.message };
        }
    }
    return results;
}

module.exports = { resolveProvider, healthCheckAll, PROVIDERS };