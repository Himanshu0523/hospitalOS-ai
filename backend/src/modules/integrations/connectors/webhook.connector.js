// credentials: { signingSecret }
// config:      { url, defaultHeaders }
// Every delivery is HMAC-SHA256 signed in header `x-hos-signature`.

const axios = require('axios');
const crypto = require('crypto');
const { Connector } = require('../connector.interface');
const connectionService = require('../connection.service');
const auditService = require('../../audit/audit.service');
const logger = require('../../../config/logger');

class WebhookConnector extends Connector {
  async send({ event, payload, actorId = null }) {
    const url = this.config.url;
    if (!url) throw new Error('Webhook: missing config.url');

    const body = JSON.stringify({ event, payload, sentAt: new Date().toISOString() });
    const secret = this.credentials.signingSecret || '';
    const signature = secret
      ? crypto.createHmac('sha256', secret).update(body).digest('hex')
      : null;

    const headers = {
      'Content-Type': 'application/json',
      'x-hos-event': event || 'unknown',
      ...(this.config.defaultHeaders || {}),
    };
    if (signature) headers['x-hos-signature'] = signature;

    try {
      const resp = await axios.post(url, body, { headers, timeout: 15000, validateStatus: () => true });
      const ok = resp.status >= 200 && resp.status < 300;
      await connectionService.markUsed(this.connection._id);
      if (!ok) await connectionService.markError(this.connection._id, `HTTP ${resp.status}`);

      auditService.record({
        hospitalId: this.hospitalId, actorId,
        action: 'integration.webhook.send',
        resourceType: 'Webhook', resourceId: null,
        status: ok ? 'success' : 'error',
        metadata: { url, event, status: resp.status },
      }).catch(() => {});

      return { ok, status: resp.status };
    } catch (e) {
      await connectionService.markError(this.connection._id, e.message);
      logger.error({ err: e.message, url, event }, 'webhook send failed');
      throw new Error(`Webhook send failed: ${e.message}`);
    }
  }
}

module.exports = WebhookConnector;