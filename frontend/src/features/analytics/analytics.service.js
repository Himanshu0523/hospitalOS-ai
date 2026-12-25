import { apiClient } from "../../services/apiClient";

export const analyticsService = {
  overview: () => apiClient.get("/analytics/overview").then((r) => r.data.data),
  aiUsageDaily: (params) => apiClient.get("/ai/dashboard/usage/daily", { params }).then((r) => r.data.data),
  aiAgentStats: (params) => apiClient.get("/ai/dashboard/agent-runs/stats", { params }).then((r) => r.data.data),
};