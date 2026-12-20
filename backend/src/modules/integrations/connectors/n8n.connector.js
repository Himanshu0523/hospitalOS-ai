const axios = require('axios');

const { Connector } = require('../connector.interface');

const connectionService = require('../connection.service');
const auditService = require('../../audit/audit.service');
const logger = require('../../../config/logger');

class N8nConnector extends Connector {
  async send({ event, payload, actorId = null }) {
    const baseUrl = this.config.baseUrl;               // e.g. 'http://n8n:5678'
    const path = this.config.path || `/webhook/hospitalos/${event}`;
    const url = `${baseUrl}${path}`;

    const headers = { 'Content-Type': 'application/json' };
    if (this.credentials.authHeader) headers.Authorization = this.credentials.authHeader;

    try {
      const resp = await axios.post(url, { event, payload, hospitalId: this.hospitalId.toString(), sentAt: new Date().toISOString() },
        { headers, timeout: 15000, validateStatus: () => true });
      const ok = resp.status >= 200 && resp.status < 300;
      await connectionService.markUsed(this.connection._id);
      if (!ok) await connectionService.markError(this.connection._id, `HTTP ${resp.status}`);
      auditService.record({
        hospitalId: this.hospitalId, actorId,
        action: 'integration.n8n.send',
        resourceType: 'n8n', resourceId: null,
        status: ok ? 'success' : 'error',
        metadata: { url, event, status: resp.status },
      }).catch(() => {});
      return { ok, status: resp.status, data: resp.data };
    } catch (e) {
      await connectionService.markError(this.connection._id, e.message);
      logger.error({ err: e.message, url }, 'n8n send failed');
      throw new Error(`n8n send failed: ${e.message}`);
    }
  }
}

module.exports = N8nConnector;