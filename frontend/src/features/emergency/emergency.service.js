import { apiClient } from "../../services/apiClient";

export const emergencyService = {
  list: (params) => apiClient.get("/emergency", { params }).then((r) => r.data.data),
  create: (payload) => apiClient.post("/emergency", payload).then((r) => r.data.data),
  updateStatus: (id, status) => apiClient.post(`/emergency/${id}/update-status`, { status }).then((r) => r.data.data),
};