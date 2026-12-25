import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { Loader2, User, Shield, Monitor, Bell, ShieldCheck, LogOut, Trash2, Plus } from "lucide-react";
import { selectAuth, clearAuth } from "../auth/authSlice";
import { settingsService } from "./settings.service";
import { disconnectSocket } from "../../services/socket";
import { authService } from "../auth/auth.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";
import { useNavigate } from "react-router-dom";

const TABS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "security", label: "Security", icon: Shield },
  { id: "sessions", label: "Sessions", icon: Monitor },
  { id: "preferences", label: "Preferences", icon: Bell },
];

export default function SettingsPage() {
  const [tab, setTab] = useState("profile");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-600 mt-1">Manage your account, security, and preferences.</p>
      </div>

      <div className="border-b border-slate-200 flex gap-1 overflow-x-auto">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={[
                "inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition",
                tab === t.id ? "border-[var(--hos-primary)] text-[var(--hos-primary)]" : "border-transparent text-slate-600 hover:text-slate-900",
              ].join(" ")}>
              <Icon className="h-4 w-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "profile" && <ProfileTab />}
      {tab === "security" && <SecurityTab />}
      {tab === "sessions" && <SessionsTab />}
      {tab === "preferences" && <PreferencesTab />}
    </div>
  );
}

function ProfileTab() {
  const { user } = useSelector(selectAuth);
  return (
    <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4 max-w-2xl">
      <h3 className="text-sm font-semibold text-slate-900">Profile information</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Name</p>
          <p className="text-slate-900 mt-0.5">{user?.name || "—"}</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Email</p>
          <p className="text-slate-900 mt-0.5">{user?.email || "—"}</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Phone</p>
          <p className="text-slate-900 mt-0.5">{user?.phone || "—"}</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Roles</p>
          <p className="text-slate-900 mt-0.5 capitalize">{(user?.roles || []).join(", ").replace(/_/g, " ")}</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Email verified</p>
          <p className="text-slate-900 mt-0.5">{user?.emailVerified ? "Yes" : "No"}</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">MFA</p>
          <p className="text-slate-900 mt-0.5">{user?.mfaEnabled ? "Enabled" : "Disabled"}</p>
        </div>
      </div>
      <p className="text-xs text-slate-500">
        To edit profile details, contact your hospital admin (Users admin can update name/phone/roles).
      </p>
    </div>
  );
}

function SecurityTab() {
  const { user } = useSelector(selectAuth);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [mfaSetup, setMfaSetup] = useState(null);
  const [mfaCode, setMfaCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [disablePw, setDisablePw] = useState("");
  const [disableCode, setDisableCode] = useState("");

  const startMfa = async () => {
    setBusy(true); setError(""); setSuccess("");
    try {
      const data = await settingsService.mfaSetup();
      setMfaSetup(data);
    } catch (e) { setError(e.response?.data?.error?.message || "MFA setup failed"); }
    finally { setBusy(false); }
  };

  const enableMfa = async () => {
    if (!/^\d{6}$/.test(mfaCode)) { setError("Enter 6-digit code"); return; }
    setBusy(true); setError(""); setSuccess("");
    try {
      const res = await settingsService.mfaEnable(mfaCode);
      setRecoveryCodes(res.recoveryCodes || []);
      setMfaSetup(null);
      setMfaCode("");
      setSuccess("MFA enabled. Save your recovery codes!");
    } catch (e) { setError(e.response?.data?.error?.message || "Enable failed"); }
    finally { setBusy(false); }
  };

  const disableMfa = async () => {
    if (!disablePw) { setError("Password required"); return; }
    setBusy(true); setError(""); setSuccess("");
    try {
      await settingsService.mfaDisable(disablePw, disableCode || undefined);
      setSuccess("MFA disabled");
      setDisablePw(""); setDisableCode("");
    } catch (e) { setError(e.response?.data?.error?.message || "Disable failed"); }
    finally { setBusy(false); }
  };

  const sendVerify = async () => {
    setBusy(true); setError(""); setSuccess("");
    try {
      await settingsService.sendVerification();
      setSuccess("Verification email sent");
    } catch (e) { setError(e.response?.data?.error?.message || "Send failed"); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-4 max-w-2xl">
      {error && <AlertBanner tone="error">{error}</AlertBanner>}
      {success && <AlertBanner tone="success">{success}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4" /> Two-factor authentication
        </h3>
        {!user?.mfaEnabled && !mfaSetup && (
          <>
            <p className="text-sm text-slate-600">MFA is currently disabled. Enable it to protect your account.</p>
            <div className="min-w-[160px]">
              <button onClick={startMfa} disabled={busy}
                className="rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] disabled:opacity-60 min-h-[44px]">
                {busy ? "Setting up..." : "Set up MFA"}
              </button>
            </div>
          </>
        )}
        {mfaSetup && (
          <div className="space-y-3">
            <p className="text-sm text-slate-700">Scan this QR code with your authenticator app, then enter the 6-digit code.</p>
            {mfaSetup.qrDataUrl && (
              <img src={mfaSetup.qrDataUrl} alt="MFA QR" className="h-48 w-48 rounded-xl border border-slate-200" />
            )}
            <p className="text-xs text-slate-500 font-mono break-all">Manual: {mfaSetup.base32}</p>
            <Field label="6-digit code" htmlFor="mfac">
              <TextInput id="mfac" inputMode="numeric" maxLength={6} value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))} placeholder="123456" />
            </Field>
            <div className="flex gap-2">
              <button onClick={() => { setMfaSetup(null); setMfaCode(""); }} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium min-h-[44px]">Cancel</button>
              <div className="min-w-[140px]"><SubmitButton loading={busy} onClick={enableMfa} type="button">Enable</SubmitButton></div>
            </div>
          </div>
        )}
        {recoveryCodes.length > 0 && (
          <div className="rounded-xl bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)] p-4 space-y-2 text-sm">
            <p className="font-semibold">Save these recovery codes — each can be used once:</p>
            <ul className="grid grid-cols-2 gap-1 font-mono text-xs">
              {recoveryCodes.map((c, i) => <li key={i} className="bg-white/60 rounded px-2 py-1">{c}</li>)}
            </ul>
          </div>
        )}
        {user?.mfaEnabled && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">MFA is enabled. To disable, provide your password{user?.mfaEnabled ? " and current MFA code" : ""}.</p>
            <Field label="Password *" htmlFor="dpw">
              <TextInput id="dpw" type="password" value={disablePw} onChange={(e) => setDisablePw(e.target.value)} />
            </Field>
            <Field label="MFA code (optional)" htmlFor="dcode">
              <TextInput id="dcode" inputMode="numeric" maxLength={6} value={disableCode} onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, ""))} />
            </Field>
            <div className="min-w-[140px]">
              <button onClick={disableMfa} disabled={busy}
                className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 min-h-[44px]">
                {busy ? "Disabling..." : "Disable MFA"}
              </button>
            </div>
          </div>
        )}
      </div>

      {!user?.emailVerified && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Email verification</h3>
          <p className="text-sm text-slate-600">Your email is not verified yet.</p>
          <div className="min-w-[160px]">
            <button onClick={sendVerify} disabled={busy}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-60 min-h-[44px]">
              {busy ? "Sending..." : "Send verification email"}
            </button>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
        <h3 className="text-sm font-semibold text-slate-900 mb-2">Change password</h3>
        <p className="text-sm text-slate-600 mb-3">Use the forgot-password flow to set a new password.</p>
        <Link to="/forgot-password" className="inline-block text-sm font-medium text-[var(--hos-primary)] hover:underline">
          Go to password reset →
        </Link>
      </div>
    </div>
  );
}

function SessionsTab() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = () => {
    setLoading(true);
    settingsService.sessions()
      .then(setItems)
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const revoke = async (id) => {
    if (!confirm("Revoke this session?")) return;
    setBusyId(id); setError(""); setSuccess("");
    try { await settingsService.revokeSession(id); setSuccess("Session revoked"); load(); }
    catch (e) { setError(e.response?.data?.error?.message || "Revoke failed"); }
    finally { setBusyId(null); }
  };

  const logoutAll = async () => {
    if (!confirm("Revoke ALL sessions across all devices? You'll be signed out everywhere.")) return;
    setError(""); setSuccess("");
    try {
      await settingsService.logoutAll();
      disconnectSocket();
      dispatch(clearAuth());
      navigate("/login", { replace: true });
    } catch (e) { setError(e.response?.data?.error?.message || "Logout-all failed"); }
  };

  return (
    <div className="space-y-4 max-w-3xl">
      {error && <AlertBanner tone="error">{error}</AlertBanner>}
      {success && <AlertBanner tone="success">{success}</AlertBanner>}

      <div className="flex justify-end">
        <button onClick={logoutAll} className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 min-h-[44px]">
          <LogOut className="h-4 w-4" /> Sign out everywhere
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : items.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">No active sessions.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((s) => (
              <li key={s._id} className="px-4 py-3 flex items-start justify-between flex-wrap gap-2">
                <div>
                  <p className="text-sm font-medium text-slate-900">IP {s.ip || "—"}</p>
                  <p className="text-xs text-slate-600 max-w-md truncate">{s.userAgent || "Unknown device"}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Created {s.createdAt ? new Date(s.createdAt).toLocaleString() : "—"}
                    {s.expiresAt && ` · Expires ${new Date(s.expiresAt).toLocaleString()}`}
                    {s.revokedAt && ` · Revoked ${new Date(s.revokedAt).toLocaleString()}`}
                  </p>
                </div>
                {!s.revokedAt && (
                  <button onClick={() => revoke(s._id)} disabled={busyId === s._id}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
                    {busyId === s._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Revoke
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function PreferencesTab() {
  return (
    <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-3 max-w-2xl">
      <h3 className="text-sm font-semibold text-slate-900">Notification preferences</h3>
      <p className="text-sm text-slate-600">Configure channels, per-type toggles, and quiet hours.</p>
      <Link to="/notifications/preferences" className="inline-block text-sm font-medium text-[var(--hos-primary)] hover:underline">
        Open notification preferences →
      </Link>
    </div>
  );
}