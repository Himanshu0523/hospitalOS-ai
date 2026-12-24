import { apiClient } from "../../services/apiClient";

export const notificationsService = {
  list: (params) => apiClient.get("/notifications", { params }).then((r) => r.data.data),
  markRead: (id) => apiClient.post(`/notifications/${id}/read`).then((r) => r.data.data),
  markAllRead: () => apiClient.post("/notifications/read-all").then((r) => r.data.data),
  getPrefs: () => apiClient.get("/notifications/preferences").then((r) => r.data.data),
  updatePrefs: (payload) => apiClient.put("/notifications/preferences", payload).then((r) => r.data.data),
};