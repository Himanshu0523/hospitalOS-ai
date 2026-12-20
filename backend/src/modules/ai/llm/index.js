
const { GeminiProvider } = require('./gemini.provider');
const { OpenAIProvider } = require('./openai.provider');
const { OllamaProvider } = require('./ollama.provider');

function getProvider(name, config = {}) {
    switch ((name || '').toLowerCase()) {
        case 'gemini': return new GeminiProvider(config);
        case 'openai': return new OpenAIProvider(config);
        case 'ollama': return new OllamaProvider(config);
        case 'none':
        default:
            return null;
    }
}

module.exports = { getProvider };