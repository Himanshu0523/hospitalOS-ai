import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Droplets, Loader2, Plus, UserPlus } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { bloodbankService } from "./bloodbank.service";
import PatientPicker from "../appointments/components/PatientPicker";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const COMPONENTS = ["whole_blood", "prbc", "platelets", "ffp", "cryo"];
const STATUS_STYLES = {
  available: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  reserved: "bg-amber-50 text-amber-700 ring-amber-200",
  issued: "bg-blue-50 text-blue-700 ring-blue-200",
  expired: "bg-red-50 text-red-700 ring-red-200",
  discarded: "bg-slate-100 text-slate-600 ring-slate-200",
};

export default function BloodBankPage() {
  const canCreate = useSelector(selectHasPermission("medical_record:create"));

  const [tab, setTab] = useState("units");
  const [units, setUnits] = useState([]);
  const [donors, setDonors] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [groupFilter, setGroupFilter] = useState("");

  // Modals
  const [showDonorModal, setShowDonorModal] = useState(false);
  const [donorForm, setDonorForm] = useState({ name: "", phone: "", bloodGroup: "O+", gender: "male" });
  const [showUnitModal, setShowUnitModal] = useState(false);
  const [unitForm, setUnitForm] = useState({
    bloodGroup: "O+",
    component: "whole_blood",
    volumeMl: "450",
    donorId: "",
    expiresAt: "",
    notes: "",
  });
  const [actionUnit, setActionUnit] = useState(null); // { id, mode: 'reserve' | 'issue' }
  const [actionPatientId, setActionPatientId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [u, d, s] = await Promise.all([
        bloodbankService.listUnits({
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(groupFilter ? { bloodGroup: groupFilter } : {}),
        }),
        bloodbankService.listDonors(),
        bloodbankService.summary().catch(() => null),
      ]);
      setUnits(u || []);
      setDonors(d || []);
      setSummary(s);
    } catch (e) {
      setError(e.response?.data?.error?.message || "Failed to load blood bank data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [statusFilter, groupFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRegisterDonor = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await bloodbankService.registerDonor({
        ...donorForm,
        phone: donorForm.phone || undefined,
      });
      setShowDonorModal(false);
      setDonorForm({ name: "", phone: "", bloodGroup: "O+", gender: "male" });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.error?.message || "Failed to register donor");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddUnit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await bloodbankService.addUnit({
        bloodGroup: unitForm.bloodGroup,
        component: unitForm.component,
        volumeMl: unitForm.volumeMl ? Number(unitForm.volumeMl) : undefined,
        donorId: unitForm.donorId || undefined,
        expiresAt: unitForm.expiresAt,
        notes: unitForm.notes || undefined,
      });
      setShowUnitModal(false);
      setUnitForm({ bloodGroup: "O+", component: "whole_blood", volumeMl: "450", donorId: "", expiresAt: "", notes: "" });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.error?.message || "Failed to add blood unit");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnitAction = async (e) => {
    e.preventDefault();
    if (!actionUnit || !actionPatientId || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      if (actionUnit.mode === "reserve") {
        await bloodbankService.reserveUnit(actionUnit.id, actionPatientId);
      } else {
        await bloodbankService.issueUnit(actionUnit.id, actionPatientId);
      }
      setActionUnit(null);
      setActionPatientId("");
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.error?.message || `Failed to ${actionUnit.mode} unit`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Blood Bank</h1>
          <p className="text-xs text-slate-500">
            {units.length} units · {donors.length} registered donors
          </p>
        </div>
        {canCreate && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDonorModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <UserPlus className="h-4 w-4" /> Register Donor
            </button>
            <button
              type="button"
              onClick={() => setShowUnitModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--hos-primary)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--hos-primary-dark)]"
            >
              <Plus className="h-4 w-4" /> Add Blood Unit
            </button>
          </div>
        )}
      </div>

      {summary && typeof summary === "object" && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Object.entries(summary).slice(0, 4).map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-white p-3.5 ring-1 ring-slate-200/70">
              <p className="text-[11px] uppercase tracking-wider text-slate-500">{k.replace(/_/g, " ")}</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">{typeof v === "object" ? JSON.stringify(v) : v}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("units")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-medium ${
              tab === "units" ? "bg-[var(--hos-primary)] text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Blood Units ({units.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("donors")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-medium ${
              tab === "donors" ? "bg-[var(--hos-primary)] text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Donors ({donors.length})
          </button>
        </div>

        {tab === "units" && (
          <div className="flex gap-2">
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none"
            >
              <option value="">All blood groups</option>
              {BLOOD_GROUPS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none"
            >
              <option value="">All statuses</option>
              <option value="available">Available</option>
              <option value="reserved">Reserved</option>
              <option value="issued">Issued</option>
              <option value="expired">Expired</option>
            </select>
          </div>
        )}
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200/70">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading...
          </div>
        ) : tab === "units" ? (
          units.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              <Droplets className="mx-auto mb-2 h-8 w-8 text-slate-300" />
              No blood units found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Unit #</th>
                    <th className="px-4 py-3">Group</th>
                    <th className="px-4 py-3">Component</th>
                    <th className="px-4 py-3">Volume</th>
                    <th className="px-4 py-3">Expires</th>
                    <th className="px-4 py-3">Status</th>
                    {canCreate && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {units.map((u) => (
                    <tr key={u._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-medium text-slate-900">{u.unitNumber}</td>
                      <td className="px-4 py-3 font-semibold text-red-700">{u.bloodGroup}</td>
                      <td className="px-4 py-3 text-slate-600">{u.component?.replace(/_/g, " ")}</td>
                      <td className="px-4 py-3 text-slate-600">{u.volumeMl ? `${u.volumeMl} mL` : "—"}</td>
                      <td className="px-4 py-3 text-slate-500">
                        {u.expiresAt ? new Date(u.expiresAt).toLocaleDateString() : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${STATUS_STYLES[u.status] || "bg-slate-100 text-slate-700"}`}>
                          {u.status}
                        </span>
                      </td>
                      {canCreate && (
                        <td className="px-4 py-3 text-right space-x-2">
                          {u.status === "available" && (
                            <button
                              type="button"
                              onClick={() => setActionUnit({ id: u._id, mode: "reserve" })}
                              className="text-xs font-medium text-amber-700 hover:underline"
                            >
                              Reserve
                            </button>
                          )}
                          {(u.status === "available" || u.status === "reserved") && (
                            <button
                              type="button"
                              onClick={() => setActionUnit({ id: u._id, mode: "issue" })}
                              className="text-xs font-medium text-[var(--hos-primary)] hover:underline"
                            >
                              Issue
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : donors.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">No donors registered yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Donor #</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Blood Group</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Gender</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {donors.map((d) => (
                  <tr key={d._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-slate-700">{d.donorNumber}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{d.name}</td>
                    <td className="px-4 py-3 font-semibold text-red-700">{d.bloodGroup}</td>
                    <td className="px-4 py-3 text-slate-600">{d.phone || "—"}</td>
                    <td className="px-4 py-3 text-slate-600 capitalize">{d.gender || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Register Donor Modal */}
      {showDonorModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <form onSubmit={handleRegisterDonor} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">Register Blood Donor</h2>
            <Field label="Full name" htmlFor="donorName">
              <TextInput id="donorName" required value={donorForm.name} onChange={(e) => setDonorForm({ ...donorForm, name: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Blood group" htmlFor="donorGroup">
                <select
                  id="donorGroup"
                  value={donorForm.bloodGroup}
                  onChange={(e) => setDonorForm({ ...donorForm, bloodGroup: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </Field>
              <Field label="Gender" htmlFor="donorGender">
                <select
                  id="donorGender"
                  value={donorForm.gender}
                  onChange={(e) => setDonorForm({ ...donorForm, gender: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </Field>
            </div>
            <Field label="Phone (optional)" htmlFor="donorPhone">
              <TextInput id="donorPhone" value={donorForm.phone} onChange={(e) => setDonorForm({ ...donorForm, phone: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowDonorModal(false)} className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
              <SubmitButton loading={submitting} type="submit">Register</SubmitButton>
            </div>
          </form>
        </div>
      )}

      {/* Add Unit Modal */}
      {showUnitModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <form onSubmit={handleAddUnit} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">Add Blood Unit</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Blood group" htmlFor="unitGroup">
                <select
                  id="unitGroup"
                  value={unitForm.bloodGroup}
                  onChange={(e) => setUnitForm({ ...unitForm, bloodGroup: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </Field>
              <Field label="Component" htmlFor="unitComp">
                <select
                  id="unitComp"
                  value={unitForm.component}
                  onChange={(e) => setUnitForm({ ...unitForm, component: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  {COMPONENTS.map((c) => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Volume (mL)" htmlFor="unitVol">
                <TextInput id="unitVol" type="number" min="50" max="1000" value={unitForm.volumeMl} onChange={(e) => setUnitForm({ ...unitForm, volumeMl: e.target.value })} />
              </Field>
              <Field label="Expires at" htmlFor="unitExp">
                <TextInput id="unitExp" type="date" required value={unitForm.expiresAt} onChange={(e) => setUnitForm({ ...unitForm, expiresAt: e.target.value })} />
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowUnitModal(false)} className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
              <SubmitButton loading={submitting} type="submit">Add Unit</SubmitButton>
            </div>
          </form>
        </div>
      )}

      {/* Reserve / Issue Modal */}
      {actionUnit && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <form onSubmit={handleUnitAction} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900 capitalize">{actionUnit.mode} Blood Unit</h2>
            <PatientPicker value={actionPatientId} onChange={setActionPatientId} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => { setActionUnit(null); setActionPatientId(""); }} className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
              <SubmitButton loading={submitting} type="submit" className="capitalize">{actionUnit.mode}</SubmitButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
