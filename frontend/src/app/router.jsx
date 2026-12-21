import { Routes, Route, Navigate } from "react-router-dom";
import LoginPage from "../features/auth/pages/LoginPage";
import RegisterPage from "../features/auth/pages/RegisterPage";
import ForgotPasswordPage from "../features/auth/pages/ForgotPasswordPage";
import ResetPasswordPage from "../features/auth/pages/ResetPasswordPage";
import VerifyEmailPage from "../features/auth/pages/VerifyEmailPage";
import MfaPage from "../features/auth/pages/MfaPage";
import UnauthorizedPage from "../features/auth/pages/UnauthorizedPage";
import NotFoundPage from "../features/auth/pages/NotFoundPage";
import ProtectedRoute from "../features/auth/ProtectedRoute";
import { useSelector } from "react-redux";
import { selectIsAuthed } from "../features/auth/authSlice";

function PublicOnly({ children }) {
  const isAuthed = useSelector(selectIsAuthed);
  return isAuthed ? <Navigate to="/dashboard" replace /> : children;
}

export default function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
      <Route path="/forgot-password" element={<PublicOnly><ForgotPasswordPage /></PublicOnly>} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/mfa" element={<MfaPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      {/* Placeholder dashboard — replace with real dashboard feature */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <div className="min-h-screen grid place-items-center bg-[var(--hos-canvas)] text-slate-800">
              <div className="rounded-2xl bg-white p-8 text-center shadow-xl">
                <h1 className="text-xl font-semibold">Dashboard</h1>
                <p className="mt-2 text-sm text-slate-600">Authenticated — replace with your dashboard feature.</p>
              </div>
            </div>
          </ProtectedRoute>
        }
      />

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}