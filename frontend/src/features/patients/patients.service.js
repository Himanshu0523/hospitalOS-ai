import { apiClient } from "../../services/apiClient";

export const patientsService = {
  list: (params) => apiClient.get("/patients", { params }).then((r) => r.data.data),
  get: (id) => apiClient.get(`/patients/${id}`).then((r) => r.data.data),
  create: (payload) => apiClient.post("/patients", payload).then((r) => r.data.data),
  update: (id, payload) => apiClient.patch(`/patients/${id}`, payload).then((r) => r.data.data),
  remove: (id) => apiClient.delete(`/patients/${id}`).then((r) => r.data.data),
};

export const documentsService = {
  listByResource: (resourceType, resourceId) =>
    apiClient
      .get("/documents", { params: { resourceType, resourceId } })
      .then((r) => r.data.data.items || []),
  upload: (formData) =>
    apiClient
      .post("/documents", formData, { headers: { "Content-Type": "multipart/form-data" } })
      .then((r) => r.data.data),
  download: (id) => apiClient.post(`/documents/${id}/download`).then((r) => r.data.data),
  remove: (id) => apiClient.delete(`/documents/${id}`).then((r) => r.data.data),
};