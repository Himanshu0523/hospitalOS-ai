import { apiClient } from "../../services/apiClient";

export const labService = {
  list: (params) => apiClient.get("/lab-orders", { params }).then((r) => r.data.data),
  get: (id) => apiClient.get(`/lab-orders/${id}`).then((r) => r.data.data),
  create: (payload) => apiClient.post("/lab-orders", payload).then((r) => r.data.data),
  collect: (id, sampleType) =>
    apiClient.post(`/lab-orders/${id}/collect`, { sampleType }).then((r) => r.data.data),
  enterResults: (id, results) =>
    apiClient.post(`/lab-orders/${id}/results`, { results }).then((r) => r.data.data),
  verify: (id) => apiClient.post(`/lab-orders/${id}/verify`).then((r) => r.data.data),
  references: (code) =>
    apiClient.get("/lab-orders/references", { params: code ? { code } : {} }).then((r) => r.data.data.items || []),
  createReference: (payload) =>
    apiClient.post("/lab-orders/references", payload).then((r) => r.data.data),
};