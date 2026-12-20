
const alertService = require('./alert.service');
const logger = require('../../config/logger');

let timer = null;

function startAlertWorker({ intervalMs = 5 * 60 * 1000 } = {}) {
  async function tick() {
    try {
      const result = await alertService.evaluateAll();
      if (result.fired > 0) logger.info(result, 'alerts fired');
    } catch (e) {
      logger.error({ err: e.message }, 'alert worker failed');
    }
  }
  tick();
  timer = setInterval(tick, intervalMs);
  timer.unref?.();
  return () => timer && clearInterval(timer);
}

module.exports = { startAlertWorker };