import { apiClient } from "../../services/apiClient";

export const approvalsService = {
  list: (params) => apiClient.get("/approvals", { params }).then((r) => r.data.data),
  get: (id) => apiClient.get(`/approvals/${id}`).then((r) => r.data.data),
  decide: (id, { approve, note }) =>
    apiClient.post(`/approvals/${id}/decide`, { approve, note }).then((r) => r.data.data),
  bulkDecide: (ids, { approve, note }) =>
    apiClient.post("/approvals/bulk-decide", { ids, approve, note }).then((r) => r.data.data),
  delegate: (id, { delegateToId, reason }) =>
    apiClient.post(`/approvals/${id}/delegate`, { delegateToId, reason }).then((r) => r.data.data),
  cancel: (id, reason) =>
    apiClient.post(`/approvals/${id}/cancel`, { reason }).then((r) => r.data.data),
};

export const usersMiniService = {
  listActive: () =>
    apiClient.get("/users", { params: { status: "active", limit: 100 } }).then((r) => r.data.data.items || []),
};