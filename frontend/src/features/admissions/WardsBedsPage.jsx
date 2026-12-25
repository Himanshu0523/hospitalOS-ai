import { useEffect, useState } from "react";
import { Loader2, Plus, Bed, Trash2 } from "lucide-react";
import { useSelector } from "react-redux";
import { selectHasPermission } from "../auth/authSlice";
import { wardsService } from "./admissions.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const WARD_TYPES = ["general", "icu", "nicu", "surgical", "maternity", "private", "isolation"];
const BED_TYPES = ["general", "icu", "private", "semi_private"];

export default function WardsBedsPage() {
  const canCreate = useSelector(selectHasPermission("admission:create"));
  const [wards, setWards] = useState([]);
  const [selectedWard, setSelectedWard] = useState(null);
  const [beds, setBeds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [bedsLoading, setBedsLoading] = useState(false);
  const [error, setError] = useState("");
  const [showWard, setShowWard] = useState(false);
  const [showBed, setShowBed] = useState(false);
  const [wardForm, setWardForm] = useState({ name: "", code: "", type: "general", floor: "1" });
  const [bedForm, setBedForm] = useState({ bedNumber: "", type: "general" });

  const load = () => {
    setLoading(true);
    wardsService.list().then((ws) => {
      setWards(ws);
      if (ws.length && !selectedWard) setSelectedWard(ws[0]);
    }).catch((e) => setError(e.response?.data?.error?.message || "Failed to load wards")).finally(() => setLoading(false));
  };
  useEffect(load, []);

  useEffect(() => {
    if (!selectedWard) { setBeds([]); return; }
    setBedsLoading(true);
    wardsService.beds(selectedWard._id)
      .then(setBeds)
      .catch(() => setBeds([]))
      .finally(() => setBedsLoading(false));
  }, [selectedWard?._id]); // eslint-disable-line

  const createWard = async () => {
    setError("");
    try {
      await wardsService.create({ ...wardForm, code: wardForm.code.toUpperCase(), totalBeds: 0 });
      setShowWard(false);
      setWardForm({ name: "", code: "", type: "general", floor: "1" });
      load();
    } catch (e) { setError(e.response?.data?.error?.message || "Create ward failed"); }
  };

  const createBed = async () => {
    setError("");
    try {
      await wardsService.createBed(selectedWard._id, bedForm);
      setShowBed(false);
      setBedForm({ bedNumber: "", type: "general" });
      wardsService.beds(selectedWard._id).then(setBeds);
    } catch (e) { setError(e.response?.data?.error?.message || "Create bed failed"); }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Wards &amp; Beds</h1>
          <p className="text-sm text-slate-600 mt-1">{wards.length} wards</p>
        </div>
        {canCreate && (
          <button onClick={() => setShowWard((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
            <Plus className="h-4 w-4" /> New Ward
          </button>
        )}
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {showWard && canCreate && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Create ward</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Field label="Name *" htmlFor="wn"><TextInput id="wn" value={wardForm.name} onChange={(e) => setWardForm({ ...wardForm, name: e.target.value })} /></Field>
            <Field label="Code *" htmlFor="wc"><TextInput id="wc" value={wardForm.code} onChange={(e) => setWardForm({ ...wardForm, code: e.target.value.toUpperCase() })} placeholder="GWA" /></Field>
            <Field label="Type" htmlFor="wt">
              <select id="wt" value={wardForm.type} onChange={(e) => setWardForm({ ...wardForm, type: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                {WARD_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Floor" htmlFor="wf"><TextInput id="wf" value={wardForm.floor} onChange={(e) => setWardForm({ ...wardForm, floor: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowWard(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium min-h-[44px]">Cancel</button>
            <div className="min-w-[140px]"><SubmitButton onClick={createWard} type="button">Create</SubmitButton></div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <aside className="rounded-2xl bg-white border border-slate-200 shadow-sm p-2 h-fit space-y-1">
          {wards.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">No wards yet.</p>
          ) : wards.map((w) => (
            <button key={w._id} onClick={() => setSelectedWard(w)}
              className={[
                "w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition",
                selectedWard?._id === w._id ? "bg-[var(--hos-info-bg)] text-[var(--hos-primary)]" : "text-slate-700 hover:bg-slate-50",
              ].join(" ")}>
              <div className="flex items-center gap-2">
                <Bed className="h-4 w-4" />
                <span>{w.name}</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 font-mono">{w.code} · {w.type}</p>
            </button>
          ))}
        </aside>

        <div className="md:col-span-2 rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-4">
          {selectedWard ? (
            <>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">{selectedWard.name}</h3>
                  <p className="text-xs text-slate-500">{selectedWard.code} · floor {selectedWard.floor || "—"} · {beds.length} beds</p>
                </div>
                {canCreate && (
                  <button onClick={() => setShowBed((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 min-h-[44px]">
                    <Plus className="h-4 w-4" /> Add bed
                  </button>
                )}
              </div>

              {showBed && canCreate && (
                <div className="rounded-xl bg-slate-50 p-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <Field label="Bed #" htmlFor="bn"><TextInput id="bn" value={bedForm.bedNumber} onChange={(e) => setBedForm({ ...bedForm, bedNumber: e.target.value })} placeholder="A-01" /></Field>
                  <Field label="Type" htmlFor="bt">
                    <select id="bt" value={bedForm.type} onChange={(e) => setBedForm({ ...bedForm, type: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                      {BED_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </Field>
                  <div className="self-end"><SubmitButton onClick={createBed} type="button">Add</SubmitButton></div>
                </div>
              )}

              {bedsLoading ? (
                <div className="grid place-items-center py-10"><Loader2 className="h-5 w-5 animate-spin" /></div>
              ) : beds.length === 0 ? (
                <p className="text-sm text-slate-500">No beds yet.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {beds.map((b) => (
                    <div key={b._id} className={`rounded-xl p-3 text-center text-sm font-semibold ${
                      b.status === "available" ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]"
                      : b.status === "occupied" ? "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]"
                      : "bg-slate-100 text-slate-600"
                    }`}>
                      {b.bedNumber}
                      <p className="text-[10px] font-normal capitalize opacity-80 mt-0.5">{b.status}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : <p className="text-sm text-slate-500">Select a ward to view beds.</p>}
        </div>
      </div>
    </div>
  );
}