import { useEffect, useState } from "react";
import { Loader2, ShieldCheck, Save } from "lucide-react";
import { rolesAdminService } from "./admin.service";
import PermissionSelector from "./components/PermissionSelector";
import { AlertBanner } from "../auth/pages/_fields";

export default function RolesPage() {
  const [roles, setRoles] = useState([]);
  const [allPerms, setAllPerms] = useState([]);
  const [activeRoleId, setActiveRoleId] = useState(null);
  const [draftPerms, setDraftPerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = () => {
    setLoading(true);
    Promise.all([rolesAdminService.list(), rolesAdminService.permissions()])
      .then(([rs, ps]) => {
        setRoles(rs);
        setAllPerms(ps);
        if (rs.length > 0 && !activeRoleId) setActiveRoleId(rs[0]._id);
      })
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []); // eslint-disable-line

  const activeRole = roles.find((r) => r._id === activeRoleId);

  useEffect(() => {
    if (activeRole) setDraftPerms(activeRole.permissions || []);
  }, [activeRoleId]); // eslint-disable-line

  const save = async () => {
    if (!activeRole) return;
    setSaving(true); setError(""); setSuccess("");
    try {
      await rolesAdminService.update(activeRole._id, draftPerms);
      setSuccess("Role updated");
      load();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Save failed");
    } finally { setSaving(false); }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Roles &amp; Permissions</h1>
        <p className="text-sm text-slate-600 mt-1">Manage what each role can do.</p>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}
      {success && <AlertBanner tone="success">{success}</AlertBanner>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <aside className="rounded-2xl bg-white border border-slate-200 shadow-sm p-2 space-y-1 h-fit">
          {roles.map((r) => (
            <button key={r._id} onClick={() => setActiveRoleId(r._id)}
              className={[
                "w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition",
                activeRoleId === r._id ? "bg-[var(--hos-info-bg)] text-[var(--hos-primary)]" : "text-slate-700 hover:bg-slate-50",
              ].join(" ")}>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4" />
                <span>{r.displayName || r.name}</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">{(r.permissions || []).length} perms{r.isSystem ? " · system" : ""}</p>
            </button>
          ))}
        </aside>

        <div className="md:col-span-2 rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
          {activeRole ? (
            <>
              <div>
                <h3 className="text-lg font-semibold text-slate-900">{activeRole.displayName || activeRole.name}</h3>
                <p className="text-xs text-slate-500 font-mono">{activeRole.name}</p>
              </div>
              <PermissionSelector all={allPerms} value={draftPerms} onChange={setDraftPerms} />
              <div className="flex justify-end">
                <div className="min-w-[140px]">
                  <button onClick={save} disabled={saving}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] disabled:opacity-60 min-h-[44px]">
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    {saving ? "Saving..." : "Save permissions"}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">Select a role to edit permissions.</p>
          )}
        </div>
      </div>
    </div>
  );
}