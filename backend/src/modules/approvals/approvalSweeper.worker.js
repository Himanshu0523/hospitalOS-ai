// Runs every 60 seconds: expires stale approvals, escalates stalled ones.
const approvalService = require('./approval.service');
const logger = require('../../config/logger');

let timer = null;

function startApprovalSweeper({ intervalMs = 60000 } = {}) {
  async function tick() {
    try {
      const result = await approvalService.sweepEscalationsAndExpiry();
      if (result.expired || result.escalated) {
        logger.info(result, 'approval sweeper');
      }
    } catch (e) {
      logger.error({ err: e.message }, 'approval sweeper failed');
    }
  }
  tick();   // run immediately on start
  timer = setInterval(tick, intervalMs);
  timer.unref?.();
  return () => timer && clearInterval(timer);
}

module.exports = { startApprovalSweeper };