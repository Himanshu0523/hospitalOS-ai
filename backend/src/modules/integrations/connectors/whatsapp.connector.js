const axios = require('axios');
const { Connector } = require('../connector.interface');

const connectionService = require('../connection.service');
const auditService = require('../../audit/audit.service');
const logger = require('../../../config/logger');

const API_VERSION = 'v18.0';

class WhatsAppConnector extends Connector {
    async healthCheck() {
        // Very lightweight check — hit the phone number info endpoint
        try {
            const { phoneNumberId } = this.config;
            const token = this.credentials.accessToken;
            if (!phoneNumberId || !token) return { ok: false, reason: 'Missing phoneNumberId or accessToken' };
            const resp = await axios.get(
                `https://graph.facebook.com/${API_VERSION}/${phoneNumberId}?fields=display_phone_number,verified_name`,
                { headers: { Authorization: `Bearer ${token}` }, timeout: 8000 }
            );
            return { ok: true, phoneNumber: resp.data.display_phone_number, verifiedName: resp.data.verified_name };
        } catch (e) {
            return { ok: false, reason: e.message };
        }
    }

  /**
   * Send a free-form text message (within 24h reply window) or a template message.
   * @param {object} params
   *   to:           recipient phone with country code (e.g. '919876543210')
   *   text:         free-form text OR template name
   *   templateName: if set, sends a template instead
   *   templateParams: array of parameter values for the template
   */
  async send({ to, text, templateName, templateParams, actorId = null }) {
        const token = this.credentials.accessToken;
        const { phoneNumberId } = this.config;
        if (!token || !phoneNumberId) throw new Error('WhatsApp: missing accessToken or phoneNumberId');

        const body = templateName
        ? {
            messaging_product: 'whatsapp',
            to,
            type: 'template',
            template: {
                name: templateName,
                language: { code: this.config.templateLanguage || 'en' },
                components: templateParams?.length
                ? [{ type: 'body', parameters: templateParams.map(p => ({ type: 'text', text: String(p) })) }]
                : undefined,
            },
            }
        : {
            messaging_product: 'whatsapp',
            to,
            type: 'text',
            text: { body: text },
            };

        try {
        const resp = await axios.post(
            `https://graph.facebook.com/${API_VERSION}/${phoneNumberId}/messages`,
            body,
            { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, timeout: 15000 }
        );
        await connectionService.markUsed(this.connection._id);
        auditService.record({
            hospitalId: this.hospitalId, actorId,
            action: 'integration.whatsapp.send',
            resourceType: 'WhatsApp',
            resourceId: null,
            status: 'success',
            metadata: { to, messageId: resp.data?.messages?.[0]?.id, template: templateName },
        }).catch(() => {});
        return { ok: true, messageId: resp.data?.messages?.[0]?.id, raw: resp.data };
        } catch (e) {
        const err = e.response?.data?.error?.message || e.message;
        await connectionService.markError(this.connection._id, err);
        auditService.record({
            hospitalId: this.hospitalId, actorId,
            action: 'integration.whatsapp.send',
            resourceType: 'WhatsApp',
            resourceId: null,
            status: 'error',
            metadata: { to, error: err },
        }).catch(() => {});
        logger.error({ err, to }, 'whatsapp send failed');
        throw new Error(`WhatsApp send failed: ${err}`);
        }
    }
}

module.exports = WhatsAppConnector;