import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { usersService } from "../appointments.service";

export default function DoctorPicker({ value, onChange, error, label = "Doctor *" }) {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    usersService.listDoctors()
      .then(setDoctors)
      .catch(() => setDoctors([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}</label>
      <div className="relative">
        <select
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          disabled={loading}
          className={[
            "w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm min-h-[44px] outline-none",
            error ? "border-[var(--hos-error-fg)]" : "border-slate-200 focus:border-[var(--hos-primary)]",
          ].join(" ")}
        >
          <option value="">{loading ? "Loading doctors..." : "Select a doctor"}</option>
          {doctors.map((d) => (
            <option key={d._id} value={d._id}>
              {d.name}{d.email ? ` — ${d.email}` : ""}
            </option>
          ))}
        </select>
        {loading && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-slate-400" />
        )}
      </div>
      {error && <p role="alert" className="mt-1 text-xs font-medium text-[var(--hos-error-fg)]">{error}</p>}
    </div>
  );
}