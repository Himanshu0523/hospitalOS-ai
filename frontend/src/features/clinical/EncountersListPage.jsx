import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { ClipboardList, Loader2, Plus, Search, History } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { encountersService } from "./clinical.service";
import { AlertBanner } from "../auth/pages/_fields";

const STATUS_STYLES = {
  draft: "bg-amber-50 text-amber-700 ring-amber-200",
  signed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amended: "bg-blue-50 text-blue-700 ring-blue-200",
};

export default function EncountersListPage() {
  const canCreate = useSelector(selectHasPermission("medical_record:create"));

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    encountersService
      .list({
        ...(status ? { status } : {}),
        ...(type ? { type } : {}),
        limit: 50,
      })
      .then((d) => {
        if (alive) setItems(d?.items || d?.encounters || (Array.isArray(d) ? d : []));
      })
      .catch((e) => {
        if (alive) setError(e.response?.data?.error?.message || "Failed to load encounters");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [status, type]);

  const filtered = items.filter((enc) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const p = enc.patientId;
    const pName = p && typeof p === "object" ? `${p.firstName || ""} ${p.lastName || ""} ${p.mrn || ""}` : "";
    return (
      pName.toLowerCase().includes(q) ||
      (enc.chiefComplaint || "").toLowerCase().includes(q) ||
      (enc.type || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Clinical Encounters</h1>
          <p className="text-xs text-slate-500">{filtered.length} encounters</p>
        </div>
        {canCreate && (
          <Link
            to="/encounters/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--hos-primary)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--hos-primary-dark)]"
          >
            <Plus className="h-4 w-4" /> New Encounter
          </Link>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200/70">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient, MRN, or chief complaint..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs outline-none focus:border-[var(--hos-primary)]"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[var(--hos-primary)]"
        >
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="signed">Signed</option>
          <option value="amended">Amended</option>
        </select>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[var(--hos-primary)]"
        >
          <option value="">All types</option>
          <option value="OPD">OPD</option>
          <option value="IPD">IPD</option>
          <option value="EMERGENCY">Emergency</option>
        </select>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200/70">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading encounters...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            <ClipboardList className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            No encounters found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Chief Complaint</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((enc) => {
                  const p = enc.patientId;
                  const pName =
                    p && typeof p === "object"
                      ? `${p.firstName || ""} ${p.lastName || ""}`.trim() || p.mrn
                      : "Patient";
                  const pId = p && typeof p === "object" ? p._id : p;
                  const st = enc.status || "draft";
                  return (
                    <tr key={enc._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {pId ? (
                          <Link to={`/patients/${pId}`} className="hover:text-[var(--hos-primary)] hover:underline">
                            {pName}
                          </Link>
                        ) : (
                          pName
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{enc.type || "OPD"}</td>
                      <td className="px-4 py-3 text-slate-700 max-w-xs truncate">
                        {enc.chiefComplaint || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${
                            STATUS_STYLES[st] || "bg-slate-100 text-slate-700 ring-slate-200"
                          }`}
                        >
                          {st}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {enc.createdAt ? new Date(enc.createdAt).toLocaleDateString() : "—"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/encounters/${enc._id}/history`}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-[var(--hos-primary)] hover:bg-blue-50"
                        >
                          <History className="h-3.5 w-3.5" /> History
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
