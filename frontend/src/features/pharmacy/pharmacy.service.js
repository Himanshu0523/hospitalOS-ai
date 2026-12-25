import { apiClient } from "../../services/apiClient";

export const medicinesAdminService = {
  list: (params) => apiClient.get("/medicines", { params }).then((r) => r.data.data),
  get: (id) => apiClient.get(`/medicines/${id}`).then((r) => r.data.data),
  create: (payload) => apiClient.post("/medicines", payload).then((r) => r.data.data),
  adjustStock: (id, payload) => apiClient.post(`/medicines/${id}/stock`, payload).then((r) => r.data.data),
  checkInteractions: (medicines) =>
    apiClient.post("/medicines/check-interactions", { medicines }).then((r) => r.data.data),
};