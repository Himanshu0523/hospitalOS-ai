
// All LLM providers implement this interface. Callers only know: complete(messages, options).

class LLMProvider {
  constructor(config) { this.config = config; }

  /**
   * @param {Array<{role:string, content:string}>} messages
   * @param {object} options - { temperature, maxTokens, model }
   * @returns {Promise<{content: string, usage: {promptTokens, completionTokens, totalTokens, estimatedCostUsd}}>}
   */
  async complete(messages, options = {}) {
    throw new Error('complete() not implemented');
  }
}

module.exports = { LLMProvider };