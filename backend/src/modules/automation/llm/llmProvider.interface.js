// Every LLM provider must implement:
//   complete({ system, messages, model, temperature, maxTokens }) → { text, usage }
//   healthCheck() → { ok: boolean }
// This is a JS interface (duck-typed). Providers below implement it.

class LLMProvider {
  async complete(/* params */) { throw new Error('Not implemented'); }
  async healthCheck() { return { ok: false }; }
}

module.exports = { LLMProvider };