import { apiClient } from "../../services/apiClient";

export const nursingService = {
  recordVitals: (payload) => apiClient.post("/nursing/vitals", payload).then((r) => r.data.data),
  listVitals: (patientId) => apiClient.get(`/nursing/vitals/${patientId}`).then((r) => r.data.data.items || []),
  addNote: (payload) => apiClient.post("/nursing/notes", payload).then((r) => r.data.data),
  listNotes: (patientId) => apiClient.get(`/nursing/notes/${patientId}`).then((r) => r.data.data.items || []),
};