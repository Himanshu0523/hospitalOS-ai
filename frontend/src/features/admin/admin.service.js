import { apiClient } from "../../services/apiClient";

export const usersAdminService = {
    list: (params) => apiClient.get("/users", { params }).then((r) => r.data.data),
    get: (id) => apiClient.get(`/users/${id}`).then((r) => r.data.data),
    update: (id, payload) => apiClient.patch(`/users/${id}`, payload).then((r) => r.data.data),
    revokeSessions: (id) => apiClient.post(`/users/${id}/revoke-sessions`).then((r) => r.data.data),
    invite: (payload) => apiClient.post("/auth/register", payload).then((r) => r.data.data),
};

export const rolesAdminService = {
    list: () => apiClient.get("/roles").then((r) => r.data.data.items || []),
    permissions: () => apiClient.get("/roles/permissions").then((r) => r.data.data.items || []),
    update: (id, permissions) =>
        apiClient.patch(`/roles/${id}`, { permissions }).then((r) => r.data.data),
};

export const departmentsAdminService = {
    list: () => apiClient.get("/departments").then((r) => r.data.data.items || []),
    create: (payload) => apiClient.post("/departments", payload).then((r) => r.data.data),
    update: (id, payload) => apiClient.patch(`/departments/${id}`, payload).then((r) => r.data.data),
};

export const auditAdminService = {
    list: (params) => apiClient.get("/audit-logs", { params }).then((r) => r.data.data),
    exportCsv: (params) =>
        apiClient.get("/audit-logs/export", { params, responseType: "blob" }).then((r) => r.data),
};

export const securityAdminService =   {
    list: (params) => apiClient.get("/security-events", { params }).then((r) => r.data.data  ),
    resolve: (id, resolution) =>    
        apiClient.post(`/security-events/${id}/resolve`, { resolution }).then((r) => r.data.data),
};

export const breakGlassAdminService =   {
    reviewQueue: (params) => apiClient.get("/break-glass/review-queue", { params }).then((r) => r.data.data  ),
    review: (id, { decision, notes })     =>
        apiClient.post(`/break-glass/${id}/review`, { decision, notes }).then((r) => r.data.data),
};