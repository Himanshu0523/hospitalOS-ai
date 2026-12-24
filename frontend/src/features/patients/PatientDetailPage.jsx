import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowLeft, Pencil, Trash2, Loader2 } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { apiClient } from "../../services/apiClient";
import { patientsService } from "./patients.service";
import PatientStatusPill from "./components/PatientStatusPill";
import DocumentsTab from "./components/DocumentsTab";
import { AlertBanner } from "../auth/pages/_fields";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "appointments", label: "Appointments" },
  { id: "encounters", label: "Encounters" },
  { id: "prescriptions", label: "Prescriptions" },
  { id: "documents", label: "Documents" },
  { id: "invoices", label: "Invoices" },
];

export default function PatientDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canUpdate = useSelector(selectHasPermission("patient:update"));
  const canDelete = useSelector(selectHasPermission("patient:delete"));
  const canManageDocs = useSelector(selectHasPermission("patient:update"));

  const [patient, setPatient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("overview");

  useEffect(() => {
    patientsService.get(id)
      .then(setPatient)
      .catch((e) => setError(e.response?.data?.error?.message || "Patient not found"))
      .finally(() => setLoading(false));
  }, [id]);

  const handleDelete = async () => {
    if (!confirm("Deactivate this patient? They will no longer appear as active.")) return;
    try {
      await patientsService.remove(id);
      navigate("/patients");
    } catch {
      setError("Delete failed");
    }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (error || !patient) return <AlertBanner tone="error">{error || "Patient not found"}</AlertBanner>;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <button onClick={() => navigate("/patients")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 self-start">
          <ArrowLeft className="h-4 w-4" /> Back to patients
        </button>
        <div className="flex gap-2">
          {canUpdate && (
            <Link to={`/patients/${id}/edit`} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 min-h-[44px]">
              <Pencil className="h-4 w-4" /> Edit
            </Link>
          )}
          {canDelete && (
            <button onClick={handleDelete} className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 min-h-[44px]">
              <Trash2 className="h-4 w-4" /> Deactivate
            </button>
          )}
        </div>
      </div>

      {/* Header card */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">{patient.firstName} {patient.lastName}</h1>
            <p className="text-sm text-slate-500 font-mono mt-1">{patient.mrn}</p>
          </div>
          <PatientStatusPill status={patient.status} />
        </div>

        <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <Info label="Gender" value={patient.gender} capitalize />
          <Info label="DOB" value={patient.dateOfBirth ? new Date(patient.dateOfBirth).toLocaleDateString() : "—"} />
          <Info label="Blood group" value={patient.bloodGroup || "—"} />
          <Info label="Phone" value={patient.phone || "—"} />
        </div>

        {(patient.allergies?.length > 0 || patient.alerts?.length > 0) && (
          <div className="mt-4 rounded-xl bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)] p-3 text-sm">
            {patient.allergies?.length > 0 && <p><strong>Allergies:</strong> {patient.allergies.join(", ")}</p>}
            {patient.alerts?.length > 0 && <p><strong>Alerts:</strong> {patient.alerts.join(", ")}</p>}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200 flex gap-1 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={[
              "px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition",
              tab === t.id
                ? "border-[var(--hos-primary)] text-[var(--hos-primary)]"
                : "border-transparent text-slate-600 hover:text-slate-900",
            ].join(" ")}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="min-h-[200px]">
        {tab === "overview" && <OverviewTab patient={patient} />}
        {tab === "appointments" && <RelatedTab label="Appointments" endpoint="appointments" params={{ patientId: id }} />}
        {tab === "encounters" && <RelatedTab label="Encounters" endpoint="encounters" params={{ patientId: id }} />}
        {tab === "prescriptions" && <RelatedTab label="Prescriptions" endpoint="prescriptions" params={{ patientId: id }} />}
        {tab === "invoices" && <RelatedTab label="Invoices" endpoint="invoices" params={{ patientId: id }} />}
        {tab === "documents" && <DocumentsTab patientId={id} canUpload={canManageDocs} />}
      </div>
    </div>
  );
}

function Info({ label, value, capitalize }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`text-sm text-slate-900 mt-0.5 ${capitalize ? "capitalize" : ""}`}>{value}</p>
    </div>
  );
}

function OverviewTab({ patient }) {
  const a = patient.address || {};
  const e = patient.emergencyContact || {};
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Address</h3>
        <p className="text-sm text-slate-700">{[a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(", ") || "—"}</p>
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Emergency contact</h3>
        {e.name ? (
          <>
            <p className="text-sm text-slate-900 font-medium">{e.name}</p>
            <p className="text-sm text-slate-600">{e.relationship} · {e.phone}</p>
          </>
        ) : <p className="text-sm text-slate-500">Not provided</p>}
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 md:col-span-2">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Email</h3>
        <p className="text-sm text-slate-700">{patient.email || "—"}</p>
      </div>
    </div>
  );
}

function RelatedTab({ label, endpoint, params }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    apiClient.get(`/${endpoint}`, { params })
      .then((r) => { if (alive) setItems(r.data.data.items || []); })
      .catch((e) => { if (alive) setError(e.response?.data?.error?.message || "Failed to load"); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [endpoint, JSON.stringify(params)]);

  if (loading) return <div className="grid place-items-center py-10"><Loader2 className="h-5 w-5 animate-spin" /></div>;
  if (error) return <AlertBanner tone="error">{error}</AlertBanner>;
  if (items.length === 0) return <div className="text-center py-10 text-sm text-slate-500">No {label.toLowerCase()} yet.</div>;

  return (
    <ul className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
      {items.map((it) => (
        <li key={it._id} className="px-4 py-3 text-sm text-slate-700">
          <pre className="text-xs text-slate-500 overflow-x-auto">{JSON.stringify(it, null, 2).slice(0, 200)}...</pre>
        </li>
      ))}
    </ul>
  );
}