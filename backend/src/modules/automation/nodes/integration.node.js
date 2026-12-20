// Calls an external provider through the hospital's configured integration connection.
//
// Config:
//   provider:    'whatsapp' | 'google_calendar' | 'webhook' | 'n8n'
//   sendArgs:    { ... } — passed to the connector's send()
//   inputTemplate: (optional) map from context → sendArgs
//
// Example (WhatsApp):
//   provider: 'whatsapp',
//   inputTemplate: { to: '{{patient.phone}}', text: 'Your appointment is confirmed' }

const dispatch = require('../../integrations/dispatch.service');

async function execute({ node, context, execution }) {
  const provider = node.config.provider;
  if (!provider) throw new Error('integration node requires config.provider');

  const sendArgs = node.config.inputTemplate
    ? substitute(node.config.inputTemplate, context)
    : (node.config.sendArgs || context);

  const result = await dispatch.dispatch({
    hospitalId: execution.hospitalId,
    provider,
    sendArgs,
    actorId: execution.triggeredBy || null,
  });

  return {
    output: result,
    context: { ...context, [`_integration_${node.id}`]: result },
  };
}

function substitute(template, ctx) {
  if (!template || typeof template !== 'object') return template;
  const out = Array.isArray(template) ? [] : {};
  for (const [k, v] of Object.entries(template)) {
    if (typeof v === 'string' && v.startsWith('{{') && v.endsWith('}}')) {
      const path = v.slice(2, -2).trim();
      out[k] = path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), ctx);
    } else if (v && typeof v === 'object') out[k] = substitute(v, ctx);
    else out[k] = v;
  }
  return out;
}

module.exports = { execute };