
const WhatsAppConnector = require('./connectors/whatsapp.connector');
const GoogleCalendarConnector = require('./connectors/googleCalendar.connector');
const WebhookConnector = require('./connectors/webhook.connector');
const N8nConnector = require('./connectors/n8n.connector');

const REGISTRY = {
    whatsapp: WhatsAppConnector,
    google_calendar: GoogleCalendarConnector,
    webhook: WebhookConnector,
    n8n: N8nConnector,
};

function getConnector(provider, opts) {
    const Cls = REGISTRY[provider];
    if (!Cls) throw new Error(`Unknown connector: ${provider}`);
    return new Cls(opts);
}

module.exports = { getConnector, REGISTRY };