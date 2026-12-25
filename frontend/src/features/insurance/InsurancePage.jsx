import { useState } from "react";
import { ShieldCheck, FileText, ClipboardCheck } from "lucide-react";
import PoliciesTab from "./PoliciesTab";
import ClaimsTab from "./ClaimsTab";
import PreAuthTab from "./PreAuthTab";

const TABS = [
  { id: "policies", label: "Policies", icon: ShieldCheck },
  { id: "claims", label: "Claims", icon: FileText },
  { id: "pre-auth", label: "Pre-Auth", icon: ClipboardCheck },
];

export default function InsurancePage() {
  const [tab, setTab] = useState("policies");
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Insurance</h1>
        <p className="text-sm text-slate-600 mt-1">Policies, claims, and pre-authorizations.</p>
      </div>

      <div className="border-b border-slate-200 flex gap-1 overflow-x-auto">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={[
                "inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition",
                tab === t.id ? "border-[var(--hos-primary)] text-[var(--hos-primary)]" : "border-transparent text-slate-600 hover:text-slate-900",
              ].join(" ")}>
              <Icon className="h-4 w-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "policies" && <PoliciesTab />}
      {tab === "claims" && <ClaimsTab />}
      {tab === "pre-auth" && <PreAuthTab />}
    </div>
  );
}