import { apiClient } from "../../services/apiClient";

export const aiDashboardService = {
  overview: (params) => apiClient.get("/ai/dashboard/overview", { params }).then((r) => r.data.data),
  usageDaily: (params) => apiClient.get("/ai/dashboard/usage/daily", { params }).then((r) => r.data.data),
  usageRecent: (params) => apiClient.get("/ai/dashboard/usage/recent", { params }).then((r) => r.data.data),
  agentRunStats: (params) => apiClient.get("/ai/dashboard/agent-runs/stats", { params }).then((r) => r.data.data),
  workflowFailures: (params) => apiClient.get("/ai/dashboard/workflows/failures", { params }).then((r) => r.data.data),
};

export const workflowsService = {
  list: (params) => apiClient.get("/automation/workflows", { params }).then((r) => r.data.data),
  get: (id) => apiClient.get(`/automation/workflows/${id}`).then((r) => r.data.data),
  create: (payload) => apiClient.post("/automation/workflows", payload).then((r) => r.data.data),
  update: (id, payload) => apiClient.patch(`/automation/workflows/${id}`, payload).then((r) => r.data.data),
  validate: (payload) => apiClient.post("/automation/workflows/validate", payload).then((r) => r.data.data),
  nodeTypes: () => apiClient.get("/automation/workflows/node-types").then((r) => r.data.data.nodeTypes),
  publish: (id) => apiClient.post(`/automation/workflows/${id}/publish`).then((r) => r.data.data),
  deactivate: (id) => apiClient.post(`/automation/workflows/${id}/deactivate`).then((r) => r.data.data),
  execute: (id, context) => apiClient.post(`/automation/workflows/${id}/execute`, context || {}).then((r) => r.data.data),
  executions: (id, params) => apiClient.get(`/automation/workflows/${id}/executions`, { params }).then((r) => r.data.data),
  nextFire: (id) => apiClient.get(`/automation/workflows/${id}/next-fire`).then((r) => r.data.data),
};

export const executionsService = {
  get: (id) => apiClient.get(`/automation/executions/${id}`).then((r) => r.data.data),
  cancel: (id) => apiClient.post(`/automation/executions/${id}/cancel`).then((r) => r.data.data),
};

export const agentsService = {
  list: (params) => apiClient.get("/automation/agents", { params }).then((r) => r.data.data),
  get: (id) => apiClient.get(`/automation/agents/${id}`).then((r) => r.data.data),
  create: (payload) => apiClient.post("/automation/agents", payload).then((r) => r.data.data),
  update: (id, payload) => apiClient.patch(`/automation/agents/${id}`, payload).then((r) => r.data.data),
  disable: (id) => apiClient.post(`/automation/agents/${id}/disable`).then((r) => r.data.data),
  invoke: (name, input) => apiClient.post(`/automation/agents/${name}/invoke`, { input }).then((r) => r.data.data),
  runs: (name) => apiClient.get(`/automation/agents/${name}/runs`).then((r) => r.data.data),
};

export const toolsService = {
  list: (params) => apiClient.get("/automation/tools", { params }).then((r) => r.data.data),
  get: (name) => apiClient.get(`/automation/tools/${name}`).then((r) => r.data.data),
  create: (payload) => apiClient.post("/automation/tools", payload).then((r) => r.data.data),
  update: (name, payload) => apiClient.patch(`/automation/tools/${name}`, payload).then((r) => r.data.data),
  test: (name, payload) => apiClient.post(`/automation/tools/${name}/test`, payload).then((r) => r.data.data),
  logs: (name) => apiClient.get(`/automation/tools/${name}/logs`).then((r) => r.data.data),
};

export const conversationsService = {
  list: (params) => apiClient.get("/ai/conversations", { params }).then((r) => r.data.data),
  get: (id, params) => apiClient.get(`/ai/conversations/${id}`, { params }).then((r) => r.data.data),
  create: (payload) => apiClient.post("/ai/conversations", payload).then((r) => r.data.data),
  sendMessage: (id, payload) => apiClient.post(`/ai/conversations/${id}/messages`, payload).then((r) => r.data.data),
  summarize: (id) => apiClient.post(`/ai/conversations/${id}/summarize`).then((r) => r.data.data),
  archive: (id) => apiClient.post(`/ai/conversations/${id}/archive`).then((r) => r.data.data),
  remove: (id) => apiClient.delete(`/ai/conversations/${id}`).then((r) => r.data.data),
};

export const alertsService = {
  list: () => apiClient.get("/ai/alerts").then((r) => r.data.data),
  create: (payload) => apiClient.post("/ai/alerts", payload).then((r) => r.data.data),
  disable: (id) => apiClient.post(`/ai/alerts/${id}/disable`).then((r) => r.data.data),
  evaluateNow: () => apiClient.post("/ai/alerts/evaluate-now").then((r) => r.data.data),
};

export const integrationsService = {
  list: (params) => apiClient.get("/integrations/connections", { params }).then((r) => r.data.data),
  get: (id) => apiClient.get(`/integrations/connections/${id}`).then((r) => r.data.data),
  create: (payload) => apiClient.post("/integrations/connections", payload).then((r) => r.data.data),
  update: (id, payload) => apiClient.patch(`/integrations/connections/${id}`, payload).then((r) => r.data.data),
  disable: (id) => apiClient.post(`/integrations/connections/${id}/disable`).then((r) => r.data.data),
  health: (provider) => apiClient.get(`/integrations/health/${provider}`).then((r) => r.data.data),
};

export const promptsService = {
  list: (params) => apiClient.get("/ai/prompts", { params }).then((r) => r.data.data),
  create: (payload) => apiClient.post("/ai/prompts", payload).then((r) => r.data.data),
  activate: (id) => apiClient.post(`/ai/prompts/${id}/activate`).then((r) => r.data.data),
};

export const evaluationsService = {
  list: (params) => apiClient.get("/ai/evaluations", { params }).then((r) => r.data.data),
  create: (payload) => apiClient.post("/ai/evaluations", payload).then((r) => r.data.data),
  averages: (params) => apiClient.get("/ai/evaluations/averages", { params }).then((r) => r.data.data),
};

export const feedbackService = {
  list: (params) => apiClient.get("/ai/feedback", { params }).then((r) => r.data.data),
  create: (payload) => apiClient.post("/ai/feedback", payload).then((r) => r.data.data),
  summary: () => apiClient.get("/ai/feedback/summary").then((r) => r.data.data),
};