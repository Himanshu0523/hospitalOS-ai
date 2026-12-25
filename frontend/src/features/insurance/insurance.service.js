import { apiClient } from "../../services/apiClient";

export const insuranceService = {
    policies: (params) => apiClient.get("/insurance/policies", { params }).then((r) => r.data.data),
    createPolicy: (payload) => apiClient.post("/insurance/policies", payload).then((r) => r.data.data),
    claims: (params) => apiClient.get("/insurance/claims", { params }).then((r) => r.data.data),
    createClaim: (payload) => apiClient.post("/insurance/claims", payload).then((r) => r.data.data),
    decideClaim: (id, payload) => apiClient.post(`/insurance/claims/${id}/decide`, payload).then((r) => r.data.data),
    syncClaim: (id) => apiClient.post(`/insurance/claims/${id}/sync-status`).then((r) => r.data.data),
    preAuth: (params) => apiClient.get("/insurance/pre-auth", { params }).then((r) => r.data.data),
    createPreAuth: (payload) => apiClient.post("/insurance/pre-auth", payload).then((r) => r.data.data),
    submitPreAuth: (id) => apiClient.post(`/insurance/pre-auth/${id}/submit`).then((r) => r.data.data),
    decidePreAuth: (id, payload) => apiClient.post(`/insurance/pre-auth/${id}/decision`, payload).then((r) => r.data.data),
};