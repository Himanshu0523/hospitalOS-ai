import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { notificationsService } from "./notifications.service";
import { AlertBanner, Field, SubmitButton } from "../auth/pages/_fields";

export default function NotificationPreferencesPage() {
  const [prefs, setPrefs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    notificationsService.getPrefs()
      .then(setPrefs)
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true); setError(""); setSuccess("");
    try {
      const updated = await notificationsService.updatePrefs(prefs);
      setPrefs(updated);
      setSuccess("Preferences saved");
    } catch (e) {
      setError(e.response?.data?.error?.message || "Save failed");
    } finally { setSaving(false); }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!prefs) return <AlertBanner tone="error">{error || "No preferences"}</AlertBanner>;

  const toggle = (key) => setPrefs((p) => ({ ...p, [key]: !p[key] }));
  const qh = prefs.quietHours || { startMinute: 1320, endMinute: 420 }; // 22:00 to 07:00
  const setQuiet = (patch) => setPrefs((p) => ({ ...p, quietHours: { ...qh, ...patch } }));

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Notification Preferences</h1>
        <p className="text-sm text-slate-600 mt-1">Choose how you want to be notified.</p>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}
      {success && <AlertBanner tone="success">{success}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900">Channels</h3>
        <Toggle label="Email notifications" checked={prefs.emailEnabled} onChange={() => toggle("emailEnabled")} />
        <Toggle label="SMS notifications" checked={prefs.smsEnabled} onChange={() => toggle("smsEnabled")} />
        <Toggle label="In-app notifications" checked={prefs.inAppEnabled} onChange={() => toggle("inAppEnabled")} />
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">Quiet hours</h3>
        <p className="text-xs text-slate-500">Suppress notifications during these hours.</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start (minute of day)" htmlFor="start">
            <input id="start" type="number" min={0} max={1439} value={qh.startMinute}
              onChange={(e) => setQuiet({ startMinute: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)] min-h-[44px]" />
          </Field>
          <Field label="End (minute of day)" htmlFor="end">
            <input id="end" type="number" min={0} max={1439} value={qh.endMinute}
              onChange={(e) => setQuiet({ endMinute: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)] min-h-[44px]" />
          </Field>
        </div>
        <p className="text-xs text-slate-500">
          Current quiet window: {String(Math.floor(qh.startMinute / 60)).padStart(2, "0")}:{String(qh.startMinute % 60).padStart(2, "0")} → {String(Math.floor(qh.endMinute / 60)).padStart(2, "0")}:{String(qh.endMinute % 60).padStart(2, "0")}
        </p>
      </div>

      <div className="flex justify-end">
        <div className="min-w-[140px]">
          <SubmitButton loading={saving} onClick={save} type="button">
            <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save preferences"}
          </SubmitButton>
        </div>
      </div>
    </div>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="flex items-center justify-between cursor-pointer">
      <span className="text-sm text-slate-700">{label}</span>
      <button type="button" onClick={onChange} aria-pressed={checked}
        className={`relative h-6 w-11 rounded-full transition ${checked ? "bg-[var(--hos-primary)]" : "bg-slate-300"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${checked ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </label>
  );
}