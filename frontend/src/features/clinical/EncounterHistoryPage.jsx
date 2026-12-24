import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, FileText, History } from "lucide-react";
import { encountersService } from "./clinical.service";
import { AlertBanner } from "../auth/pages/_fields";

export default function EncounterHistoryPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    encountersService.history(id)
      .then(setData)
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load history"))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (error || !data) return <AlertBanner tone="error">{error || "Not found"}</AlertBanner>;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back
      </button>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 flex items-center gap-2">
          <History className="h-6 w-6" /> Encounter History
        </h1>
        <p className="text-sm text-slate-600 mt-1">Status: <strong>{data.currentStatus}</strong></p>
      </div>

      <ul className="space-y-3">
        {(data.versions || []).map((v, i) => (
          <li key={i} className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-2">
              <FileText className="h-4 w-4 text-slate-500" />
              <p className="text-sm font-semibold text-slate-900">
                Version {v.version} — {v.type}
              </p>
              <span className="text-xs text-slate-500 ml-auto">{v.at ? new Date(v.at).toLocaleString() : ""}</span>
            </div>
            {v.reason && <p className="text-xs text-slate-600 mb-2"><strong>Reason:</strong> {v.reason}</p>}
            <pre className="text-xs text-slate-600 bg-slate-50 rounded-lg p-3 overflow-x-auto">
              {JSON.stringify(v.content || {}, null, 2)}
            </pre>
          </li>
        ))}
      </ul>
    </div>
  );
}