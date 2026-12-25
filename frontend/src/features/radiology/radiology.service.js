import { apiClient } from "../../services/apiClient";

export const radiologyService = {
  list: (params) => apiClient.get("/radiology", { params }).then((r) => r.data.data),
  get: (id) => apiClient.get(`/radiology/${id}`).then((r) => r.data.data),
  create: (payload) => apiClient.post("/radiology", payload).then((r) => r.data.data),
  schedule: (id, scheduledAt) =>
    apiClient.post(`/radiology/${id}/schedule`, { scheduledAt }).then((r) => r.data.data),
  report: (id, payload) =>
    apiClient.post(`/radiology/${id}/report`, payload).then((r) => r.data.data),
  verify: (id) => apiClient.post(`/radiology/${id}/verify`).then((r) => r.data.data),
};