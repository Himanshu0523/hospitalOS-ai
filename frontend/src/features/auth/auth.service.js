import { apiClient, ensureCsrfToken } from "../../services/apiClient";

export const authService = {
  login: (payload) => apiClient.post("/auth/login", payload).then((r) => r.data.data),

  register: (payload) => apiClient.post("/auth/register", payload).then((r) => r.data.data),

  refresh: () => apiClient.post("/auth/refresh").then((r) => r.data.data),

  me: () => apiClient.get("/auth/me").then((r) => r.data.data.user),

  logout: () => apiClient.post("/auth/logout").then((r) => r.data),

  logoutAll: () => apiClient.post("/auth/logout-all").then((r) => r.data),

  forgotPassword: (payload) =>
    apiClient.post("/auth/forgot-password", payload).then((r) => r.data.data),

  resetPassword: (payload) =>
    apiClient.post("/auth/reset-password", payload).then((r) => r.data.data),

  verifyEmail: (token) =>
    apiClient.post("/auth/verify-email", { token }).then((r) => r.data.data),

  sendVerification: () => apiClient.post("/auth/send-verification").then((r) => r.data.data),

  csrfToken: () => ensureCsrfToken(true),
};