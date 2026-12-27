import { apiClient } from "../../services/apiClient";

export const physiotherapyService = {
  listSessions: (params) => apiClient.get("/physiotherapy/sessions", { params }).then((r) => r.data.data.items),
  createSession: (payload) => apiClient.post("/physiotherapy/sessions", payload).then((r) => r.data.data),
  completeSession: (id, payload) => apiClient.post(`/physiotherapy/sessions/${id}/complete`, payload).then((r) => r.data.data),
};
