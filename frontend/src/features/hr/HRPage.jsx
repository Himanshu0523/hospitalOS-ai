import { useState } from "react";
import { Users, CalendarCheck, CalendarOff } from "lucide-react";
import EmployeesTab from "./EmployeesTab";
import AttendanceTab from "./AttendanceTab";
import LeavesTab from "./LeavesTab";

const TABS = [
  { id: "employees", label: "Employees", icon: Users },
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "leaves", label: "Leaves", icon: CalendarOff },
];

export default function HRPage() {
  const [tab, setTab] = useState("employees");
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">HR</h1>
        <p className="text-sm text-slate-600 mt-1">Employees, attendance, and leave requests.</p>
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

      {tab === "employees" && <EmployeesTab />}
      {tab === "attendance" && <AttendanceTab />}
      {tab === "leaves" && <LeavesTab />}
    </div>
  );
}