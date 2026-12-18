
// Executes a registered tool. Phase 1 supports:
//   - kind 'node_internal': in-process tool (send_notification, log)
//   - kind 'ai_service': HTTP call to Python agent service
//   - kind 'node_api': HTTP call back to Node API (rare; internal modules call directly)
const axios = require('axios');

const config = require('../../../config/environment');
const AgentTool = require('../agentTool.model');
const logger = require('../../../config/logger');

const INTERNAL_TOOLS = {
  log: async ({ node, context }) => ({ logged: true, message: node.config.message || '', context }),
  noop: async ({ context }) => ({ ok: true, context }),
};

async function execute({ node, context, execution, workflow }) {
  const toolName = node.config.tool;
  const tool = await AgentTool.findOne({ name: toolName, enabled: true }).lean();
  if (!tool) throw new Error(`Tool "${toolName}" not registered`);

  if (tool.kind === 'node_internal') {
    const fn = INTERNAL_TOOLS[toolName];
    if (!fn) throw new Error(`Internal tool "${toolName}" has no implementation`);
    const result = await fn({ node, context });
    return { output: result, context: { ...context, [`_tool_${node.id}`]: result } };
  }

  if (tool.kind === 'ai_service') {
    const url = tool.config?.endpoint || `${process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000'}${tool.config?.path || ''}`;
    const body = { ...context, ...(node.config.input || {}) };
    const resp = await axios.post(url, body, { timeout: 20000 });
    return { output: resp.data, context: { ...context, [`_tool_${node.id}`]: resp.data } };
  }

  if (tool.kind === 'node_api') {
    const base = config.apiSelfBase || `http://127.0.0.1:${config.port}${config.apiPrefix}`;
    const method = (tool.config?.method || 'GET').toLowerCase();
    const path = tool.config?.path;
    const url = `${base}${path}`;
    const headers = {};
    // Service-level auth — Phase 1 uses an internal header placeholder.
    // In production this should use a dedicated service JWT.
    if (process.env.INTERNAL_SERVICE_TOKEN) {
      headers.Authorization = `Bearer ${process.env.INTERNAL_SERVICE_TOKEN}`;
    }
    const resp = method === 'get'
      ? await axios.get(url, { headers, params: context })
      : await axios.post(url, context, { headers });
    return { output: resp.data, context: { ...context, [`_tool_${node.id}`]: resp.data } };
  }

  throw new Error(`Unknown tool kind: ${tool.kind}`);
}

module.exports = { execute };