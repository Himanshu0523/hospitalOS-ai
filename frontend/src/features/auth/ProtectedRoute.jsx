import { useEffect, useRef } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { selectAuth, selectIsAuthed, setCredentials, clearAuth, setStatus } from "./authSlice";
import { authService } from "./auth.service";
import { bindApiClient, ensureCsrfToken } from "../../services/apiClient";
import { store } from "../../app/store";

export default function ProtectedRoute({ children, requiredPermission }) {
  const dispatch = useDispatch();
  const location = useLocation();
  const { user, accessToken, permissions } = useSelector(selectAuth);
  const isAuthed = useSelector(selectIsAuthed);
  const bootstrapped = useRef(false);

  // Bind apiClient hooks once
  useEffect(() => {
    bindApiClient({
      getToken: () => store.getState().auth.accessToken,
      onUnauth: () => dispatch(clearAuth()),
    });
  }, [dispatch]);

  // On first mount with token but no user → fetch /auth/me
  useEffect(() => {
    if (!isAuthed || user || bootstrapped.current) return;
    bootstrapped.current = true;
    dispatch(setStatus("loading"));
    authService
      .me()
      .then((me) => dispatch(setCredentials({ accessToken, user: me })))
      .catch(() => dispatch(clearAuth()));
  }, [isAuthed, user, accessToken, dispatch]);

  // 13-minute background refresh (15-min token expiry)
  useEffect(() => {
    if (!isAuthed) return;
    const id = setInterval(async () => {
      try {
        // Refresh requires CSRF (cookie-auth mutation)
        await ensureCsrfToken();
        const data = await authService.refresh();
        dispatch(setCredentials({ accessToken: data.accessToken, user: data.user }));
      } catch {
        dispatch(clearAuth());
      }
    }, 13 * 60 * 1000);
    return () => clearInterval(id);
  }, [isAuthed, dispatch]);

  if (!isAuthed) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  if (!user) {
    return (
      <div className="min-h-screen grid place-items-center bg-[var(--hos-canvas)]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--hos-primary)] border-t-transparent" />
      </div>
    );
  }

  if (requiredPermission && !permissions.includes(requiredPermission) && !permissions.includes("*")) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
}