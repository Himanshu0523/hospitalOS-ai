import { apiClient } from "../../services/apiClient";

export const opdService = {
  checkin: (payload) => apiClient.post("/opd/checkin", payload).then((r) => r.data.data),
  start: (id) => apiClient.post(`/opd/${id}/start`).then((r) => r.data.data),
  complete: (id, notes) =>
    apiClient.post(`/opd/${id}/complete`, { notes: notes || undefined }).then((r) => r.data.data),
  queue: (params) => apiClient.get("/opd/queue", { params }).then((r) => r.data.data.items || []),
};

export const encountersService = {
  list: (params) => apiClient.get("/encounters", { params }).then((r) => r.data.data),
  create: (payload) => apiClient.post("/encounters", payload).then((r) => r.data.data),
  sign: (id) => apiClient.post(`/encounters/${id}/sign`).then((r) => r.data.data),
  amend: (id, reason, updates) =>
    apiClient.post(`/encounters/${id}/amend`, { reason, updates }).then((r) => r.data.data),
  history: (id) => apiClient.get(`/encounters/${id}/history`).then((r) => r.data.data),
};

export const prescriptionsService = {
  list: (params) => apiClient.get("/prescriptions", { params }).then((r) => r.data.data),
  create: (payload) => apiClient.post("/prescriptions", payload).then((r) => r.data.data),
  dispense: (id) => apiClient.post(`/prescriptions/${id}/dispense`).then((r) => r.data.data),
};

export const medicinesService = {
  search: (search) =>
    apiClient.get("/medicines", { params: { search, limit: 15 } }).then((r) => r.data.data.items || []),
  checkInteractions: (names) =>
    apiClient.post("/medicines/check-interactions", { medicines: names }).then((r) => r.data.data),
};