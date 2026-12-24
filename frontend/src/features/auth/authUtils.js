/**
 * Validate a post-auth redirect target so it only allows same-origin relative paths
 * and avoids self-redirect loops back to /login.
 */
export function safeRedirect(r) {
  if (!r || !r.startsWith("/") || r.startsWith("//") || r.includes("\\")) return "/dashboard";
  if (r === "/login" || r.startsWith("/login?") || r.startsWith("/login/")) return "/dashboard";
  try {
    const u = new URL(r, window.location.origin);
    return u.origin === window.location.origin ? r : "/dashboard";
  } catch {
    return "/dashboard";
  }
}

