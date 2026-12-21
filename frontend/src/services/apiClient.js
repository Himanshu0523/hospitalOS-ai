import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";


export const apiClient = axios.create({
  baseURL: BASE_URL,
  withCredentials: true, // sends hos_refresh + hos_csrf cookies
  headers: { "Content-Type": "application/json" },
});

// In-memory wiring (avoids circular imports with redux store)
let getAccessToken = () => null;
let onUnauthorized = () => {};
let csrfToken = null;
let csrfPromise = null;

export function bindApiClient({ getToken, onUnauth }) {
  getAccessToken = getToken;
  onUnauthorized = onUnauth;
}

/** Fetch & cache CSRF token. Safe to call multiple times — deduped. */
export async function ensureCsrfToken(force = false) {
  if (csrfToken && !force) return csrfToken;
  if (csrfPromise && !force) return csrfPromise;
  csrfPromise = apiClient
    .get("/auth/csrf-token")
    .then((r) => {
      csrfToken = r.data.data.csrfToken;
      return csrfToken;
    })
    .finally(() => { csrfPromise = null; });
  return csrfPromise;
}

export function clearCsrfToken() {
  csrfToken = null;
}

// ---------- Request interceptor: Bearer + CSRF ----------
apiClient.interceptors.request.use(async (config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;

  // Attach CSRF to cookie-auth mutations (no Bearer) OR whenever available
  const method = (config.method || "get").toUpperCase();
  const isMutation = ["POST", "PATCH", "PUT", "DELETE"].includes(method);
  const url = config.url || "";

  // Skip CSRF on public auth endpoints (backend whitelists them anyway)
  const PUBLIC_AUTH = [
    "/auth/login",
    "/auth/register",
    "/auth/forgot-password",
    "/auth/reset-password",
    "/auth/verify-email",
    "/auth/csrf-token",
    "/auth/otp/request",
    "/auth/otp/verify",
  ];
  const isPublic = PUBLIC_AUTH.some((p) => url.includes(p));

  if (isMutation && !token && !isPublic) {
    // Cookie-auth mutation (refresh, logout) → must send CSRF
    try {
      const csrf = await ensureCsrfToken();
      if (csrf) config.headers["x-csrf-token"] = csrf;
    } catch { /* let the request fail naturally */ }
  }
  return config;
});

// ---------- Response interceptor: 401 refresh queue ----------
let refreshing = null;

apiClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { response, config: original } = error;
    if (!response || !original) return Promise.reject(error);

    const code = response.data?.error?.code;
    const url = original?.url || "";
    const isRefreshCall = url.includes("/auth/refresh");
    const isLoginCall = url.includes("/auth/login");

    // 401 TOKEN_EXPIRED → try silent refresh once
    if (response.status === 401 && code === "TOKEN_EXPIRED" && !original._retry && !isRefreshCall && !isLoginCall) {
      original._retry = true;
      if (!refreshing) {
        refreshing = apiClient
          .post("/auth/refresh")
          .then((r) => r.data.data.accessToken)
          .finally(() => { refreshing = null; });
      }
      try {
        const newToken = await refreshing;
        original.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(original);
      } catch (e) {
        onUnauthorized();
        return Promise.reject(e);
      }
    }

    // 403 CSRF_FAILED → refetch CSRF, retry once
    if (response.status === 403 && code === "CSRF_FAILED" && !original._retry) {
      original._retry = true;
      try {
        const csrf = await ensureCsrfToken(true);
        original.headers["x-csrf-token"] = csrf;
        return apiClient(original);
      } catch (e) {
        return Promise.reject(error);
      }
    }

    // Session gone (refresh failed / revoked / no token)
    if (
      response.status === 401 &&
      !isRefreshCall &&
      !isLoginCall &&
      ["SESSION_INVALID", "NO_REFRESH_TOKEN", "INVALID_TOKEN", "UNAUTHORIZED"].includes(code)
    ) {
      onUnauthorized();
    }

    return Promise.reject(error);
  }
);