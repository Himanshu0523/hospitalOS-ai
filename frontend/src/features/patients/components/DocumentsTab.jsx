import { useEffect, useRef, useState } from "react";
import { Download, Trash2, FileText, Loader2 } from "lucide-react";
import { documentsService } from "../patients.service";
import { AlertBanner } from "../../auth/pages/_fields";

const CATEGORIES = ["id_proof", "prescription", "lab_report", "discharge", "invoice", "claim", "image", "consent", "other"];

export default function DocumentsTab({ patientId, canUpload }) {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [category, setCategory] = useState("id_proof");
  const fileRef = useRef(null);

  const reload = () => {
    setLoading(true);
    documentsService.listByResource("patient", patientId)
      .then(setDocs)
      .catch(() => setError("Failed to load documents"))
      .finally(() => setLoading(false));
  };

  useEffect(reload, [patientId]);

  const handleUpload = async (file) => {
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("resourceType", "patient");
      fd.append("resourceId", patientId);
      fd.append("category", category);
      await documentsService.upload(fd);
      reload();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleDownload = async (doc) => {
    try {
      const { url } = await documentsService.download(doc._id);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      setError("Download failed");
    }
  };

  const handleDelete = async (doc) => {
    if (!confirm(`Delete "${doc.originalName}"?`)) return;
    try {
      await documentsService.remove(doc._id);
      reload();
    } catch {
      setError("Delete failed");
    }
  };

  return (
    <div className="space-y-4">
      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {canUpload && (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 p-4 flex flex-col sm:flex-row items-center gap-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white min-h-[44px]"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c.replace(/_/g, " ")}</option>
            ))}
          </select>
          <input
            ref={fileRef}
            type="file"
            onChange={(e) => handleUpload(e.target.files?.[0])}
            className="flex-1 text-sm"
            disabled={uploading}
          />
          {uploading && <Loader2 className="h-4 w-4 animate-spin text-[var(--hos-primary)]" />}
        </div>
      )}

      {loading ? (
        <div className="grid place-items-center py-10"><Loader2 className="h-5 w-5 animate-spin" /></div>
      ) : docs.length === 0 ? (
        <div className="text-center py-10 text-sm text-slate-500">
          <FileText className="mx-auto h-8 w-8 text-slate-300 mb-2" />
          No documents uploaded.
        </div>
      ) : (
        <ul className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
          {docs.map((d) => (
            <li key={d._id} className="flex items-center gap-3 px-4 py-3">
              <FileText className="h-5 w-5 text-slate-400 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">{d.originalName}</p>
                <p className="text-xs text-slate-500">
                  {d.category?.replace(/_/g, " ")} · {(d.sizeBytes / 1024).toFixed(1)} KB
                  {d.version > 1 && ` · v${d.version}`}
                </p>
              </div>
              <button onClick={() => handleDownload(d)} className="p-2 rounded-lg hover:bg-slate-100" aria-label="Download">
                <Download className="h-4 w-4 text-slate-600" />
              </button>
              {canUpload && (
                <button onClick={() => handleDelete(d)} className="p-2 rounded-lg hover:bg-red-50" aria-label="Delete">
                  <Trash2 className="h-4 w-4 text-red-600" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}