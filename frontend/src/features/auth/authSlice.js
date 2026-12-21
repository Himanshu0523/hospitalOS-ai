import { createSlice } from "@reduxjs/toolkit";

/**
 * Normalize user shape.
 * - On /auth/login: roles are objects [{_id, name, displayName, permissions}],
 *   permissions are nested inside roles (no top-level permissions field).
 * - On /auth/me: roles are strings ["super_admin"],
 *   permissions is a flat array of strings.
 */
export function normalizeUser(user) {
  if (!user) return null;
  const roleNames = (user.roles || []).map((r) => (typeof r === "string" ? r : r.name));

  let permissions = user.permissions;
  if (!permissions) {
    permissions = (user.roles || [])
      .filter((r) => typeof r === "object")
      .flatMap((r) => r.permissions || []);
  }

  return {
    ...user,
    roles: roleNames,
    permissions: Array.from(new Set(permissions)),
  };
}

const initialState = {
  accessToken: null, // memory only
  user: null,
  permissions: [],
  status: "idle", // idle | loading | authenticated | anonymous
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setCredentials(state, { payload: { accessToken, user } }) {
      const normalized = normalizeUser(user);
      state.accessToken = accessToken;
      state.user = normalized;
      state.permissions = normalized?.permissions ?? [];
      state.status = "authenticated";
    },
    setUser(state, { payload }) {
      const normalized = normalizeUser(payload);
      state.user = normalized;
      state.permissions = normalized?.permissions ?? [];
    },
    clearAuth(state) {
      state.accessToken = null;
      state.user = null;
      state.permissions = [];
      state.status = "anonymous";
    },
    setStatus(state, { payload }) {
      state.status = payload;
    },
  },
});

export const { setCredentials, setUser, clearAuth, setStatus } = authSlice.actions;
export default authSlice.reducer;

export const selectAuth = (s) => s.auth;
export const selectIsAuthed = (s) => Boolean(s.auth.accessToken);
export const selectHasPermission = (perm) => (s) =>
  s.auth.permissions.includes(perm) || s.auth.permissions.includes("*");