import { apiClient } from "../../services/apiClient";

export const settingsService = {
    sessions: () => apiClient.get("/auth/sessions").then((r) => r.data.data.items || []),
    revokeSession: (id) => apiClient.delete(`/auth/sessions/${id}`).then((r) => r.data.data),
    logoutAll: () => apiClient.post("/auth/logout-all").then((r) => r.data),
    mfaSetup: () => apiClient.post("/auth/mfa/setup").then((r) => r.data.data),
    mfaEnable: (token) => apiClient.post("/auth/mfa/enable", { token }).then((r) => r.data.data),
    mfaDisable: (password, token) => apiClient.post("/auth/mfa/disable", { password, token }).then((r) => r.data.data),
    sendVerification: () => apiClient.post("/auth/send-verification").then((r) => r.data.data),
};