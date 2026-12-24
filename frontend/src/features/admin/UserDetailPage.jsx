import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, Save, ShieldAlert } from "lucide-react";
import { usersAdminService, departmentsAdminService } from "./admin.service";
import RolePill from "./components/RolePill";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const ALL_ROLES = ["super_admin", "hospital_admin", "doctor", "nurse", "receptionist", "lab_technician", "pharmacist", "billing_executive", "hr", "auditor", "medical_director"];

export default function UserDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({ name: "", phone: "", roleNames: [], departmentIds: [], status: "active" });

  useEffect(() => {
    Promise.all([
      usersAdminService.get(id),
      departmentsAdminService.list().catch(() => []),
    ])
      .then(([u, deps]) => {
        setUser(u);
        setDepartments(deps);
        setForm({
          name: u.name || "",
          phone: u.phone || "",
          roleNames: (u.roles || []).map((r) => (typeof r === "string" ? r : r.name)),
          departmentIds: u.departmentIds || [],
          status: u.status || "active",
        });
      })
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  }, [id]);

  const toggleRole = (role) => {
    setForm((f) => ({
      ...f,
      roleNames: f.roleNames.includes(role)
        ? f.roleNames.filter((r) => r !== role)
        : [...f.roleNames, role],
    }));
  };

  const toggleDept = (depId) => {
    setForm((f) => ({
      ...f,
      departmentIds: f.departmentIds.includes(depId)
        ? f.departmentIds.filter((d) => d !== depId)
        : [...f.departmentIds, depId],
    }));
  };

  const save = async () => {
    setSaving(true); setError(""); setSuccess("");
    try {
      const updated = await usersAdminService.update(id, form);
      setUser(updated);
      setSuccess("User updated");
    } catch (e) {
      setError(e.response?.data?.error?.message || "Save failed");
    } finally { setSaving(false); }
  };

  const revoke = async () => {
    if (!confirm("Revoke all active sessions for this user?")) return;
    setError(""); setSuccess("");
    try {
      await usersAdminService.revokeSessions(id);
      setSuccess("All sessions revoked");
    } catch (e) {
      setError(e.response?.data?.error?.message || "Revoke failed");
    }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!user) return <AlertBanner tone="error">{error || "User not found"}</AlertBanner>;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button onClick={() => navigate("/admin/users")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to users
      </button>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}
      {success && <AlertBanner tone="success">{success}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{user.name}</h1>
          <p className="text-sm text-slate-600">{user.email}</p>
          <div className="flex flex-wrap gap-1 mt-2">
            {(user.roles || []).map((r, i) => <RolePill key={i} role={r} />)}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Name" htmlFor="name">
            <TextInput id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Phone" htmlFor="phone">
            <TextInput id="phone" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
        </div>

        <Field label="Status" htmlFor="status">
          <select id="status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
          </select>
        </Field>

        <div>
          <p className="text-sm font-medium text-slate-700 mb-2">Roles</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {ALL_ROLES.map((r) => (
              <label key={r} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer text-sm">
                <input type="checkbox" checked={form.roleNames.includes(r)} onChange={() => toggleRole(r)} className="h-4 w-4 rounded border-slate-300" />
                <span className="capitalize">{r.replace(/_/g, " ")}</span>
              </label>
            ))}
          </div>
        </div>

        {departments.length > 0 && (
          <div>
            <p className="text-sm font-medium text-slate-700 mb-2">Departments</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {departments.map((d) => (
                <label key={d._id} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer text-sm">
                  <input type="checkbox" checked={form.departmentIds.includes(d._id)} onChange={() => toggleDept(d._id)} className="h-4 w-4 rounded border-slate-300" />
                  <span>{d.name}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-3 justify-between pt-2 border-t border-slate-100 flex-wrap">
          <button onClick={revoke} className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 min-h-[44px]">
            <ShieldAlert className="h-4 w-4" /> Revoke all sessions
          </button>
          <div className="min-w-[160px]">
            <SubmitButton loading={saving} onClick={save} type="button">
              <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save changes"}
            </SubmitButton>
          </div>
        </div>
      </div>
    </div>
  );
}