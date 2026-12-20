// High-level helper: send an event to a provider via the hospital's active connection.
// Used by workflow nodes, notification workers, and the outbox bridge.

const connectionService = require('./connection.service');
const registry = require('./registry');
const auditService = require('../audit/audit.service');
const logger = require('../../config/logger');

async function dispatch({ hospitalId, provider, sendArgs, actorId = null }) {
  const connection = await connectionService.getActiveForProvider(hospitalId, provider);
  const connector = registry.getConnector(provider, { hospitalId, connection });
  try {
    const result = await connector.send({ ...sendArgs, actorId });
    return { ok: true, provider, result };
  } catch (e) {
    logger.error({ err: e.message, provider, hospitalId }, 'dispatch failed');
    auditService.record({
      hospitalId, actorId,
      action: `integration.${provider}.error`,
      resourceType: 'Integration',
      resourceId: connection._id,
      status: 'error',
      metadata: { error: e.message },
    }).catch(() => {});
    throw e;
  }
}

async function healthCheck({ hospitalId, provider }) {
  const connection = await connectionService.getActiveForProvider(hospitalId, provider);
  const connector = registry.getConnector(provider, { hospitalId, connection });
  return connector.healthCheck();
}

module.exports = { dispatch, healthCheck };