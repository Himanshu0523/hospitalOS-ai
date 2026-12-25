import { apiClient } from "../../services/apiClient";

export const wardsService = {
    list: () => apiClient.get("/wards").then((r) => r.data.data.items || []),
    create: (payload) => apiClient.post("/wards", payload).then((r) => r.data.data),
    beds: (wardId) => apiClient.get(`/wards/${wardId}/beds`).then((r) => r.data.data.items || []),
    createBed: (wardId, payload) => apiClient.post(`/wards/${wardId}/beds`, payload).then((r) => r.data.data),
};

export const admissionsService = {
    list: (params) => apiClient.get("/admissions", { params }).then((r) => r.data.data),
    get: (id) => apiClient.get(`/admissions/${id}`).then((r) => r.data.data),
    create: (payload) => apiClient.post("/admissions", payload).then((r) => r.data.data),
    discharge: (id, payload) => apiClient.post(`/admissions/${id}/discharge`, payload).then((r) => r.data.data),
};