import { Construction } from "lucide-react";

export default function PlaceholderPage({ title = "Coming soon" }) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-10 text-center">
      <div className="mx-auto h-14 w-14 rounded-2xl bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)] grid place-items-center">
        <Construction className="h-7 w-7" />
      </div>
      <h1 className="mt-4 text-lg font-semibold text-slate-900">{title}</h1>
      <p className="mt-1.5 text-sm text-slate-600">
        This module is under construction. It will be available in a future update.
      </p>
    </div>
  );
}