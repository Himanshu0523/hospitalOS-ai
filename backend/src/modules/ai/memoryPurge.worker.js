

// Runs hourly: deletes messages belonging to expired conversations.
// (TTL index on Conversation auto-deletes the conversation; this worker cleans up messages
//  because ConversationMessage has no TTL of its own — it's tied to the conversation.)
const memoryService = require('./memory.service');
const logger = require('../../config/logger');

let timer = null;

function startMemoryPurgeWorker({ intervalMs = 60 * 60 * 1000 } = {}) {
  async function tick() {
    try {
      const result = await memoryService.purgeExpired();
      if (result.conversations > 0) logger.info(result, 'memory purge');
    } catch (e) {
      logger.error({ err: e.message }, 'memory purge failed');
    }
  }
  tick();
  timer = setInterval(tick, intervalMs);
  timer.unref?.();
  return () => timer && clearInterval(timer);
}

module.exports = { startMemoryPurgeWorker };