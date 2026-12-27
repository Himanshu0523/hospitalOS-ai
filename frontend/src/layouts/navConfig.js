import {
  LayoutDashboard, Users, Calendar, Stethoscope, ClipboardList,
  Pill, FlaskConical, Scan, Bed, CreditCard, ShieldCheck, ShieldAlert, UserCog,
  Bell, Settings, Brain, Workflow, Activity, FileText,
  Wrench, AlertTriangle, Plug, Droplets, Truck, Utensils,
} from "lucide-react";

// Each item: { to, label, icon, permission? }
// permission = single string; item shown only if user has it (or "*")
// group = sidebar section header

export const NAV_GROUPS = [
  {
    label: "Overview",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Clinical",
    items: [
      { to: "/patients",          label: "Patients",         icon: Users,          permission: "patient:read" },
      { to: "/appointments",      label: "Appointments",     icon: Calendar,       permission: "appointment:read" },
      { to: "/doctor-schedules",  label: "Doctor Schedules", icon: Calendar,       permission: "doctor:read" },
      { to: "/opd",               label: "OPD Queue",        icon: Stethoscope,    permission: "appointment:read" },
      { to: "/encounters",        label: "Encounters",       icon: ClipboardList,  permission: "medical_record:read" },
      { to: "/prescriptions",     label: "Prescriptions",    icon: Pill,           permission: "prescription:read" },
      { to: "/laboratory",        label: "Laboratory",       icon: FlaskConical,   permission: "lab_order:read" },
      { to: "/radiology",         label: "Radiology",        icon: Scan,           permission: "lab_order:read" },
      { to: "/admissions",        label: "Admissions",       icon: Bed,            permission: "admission:read" },
      { to: "/bloodbank",         label: "Blood Bank",       icon: Droplets,       permission: "medical_record:read" },
      { to: "/ambulance",         label: "Ambulance",        icon: Truck,          permission: "appointment:read" },
      { to: "/kitchen",           label: "Kitchen & Diet",   icon: Utensils,       permission: "medical_record:read" },
      { to: "/physiotherapy",     label: "Physiotherapy",    icon: Activity,       permission: "medical_record:read" },
      { to: "/pharmacy",          label: "Pharmacy",         icon: Pill,           permission: "pharmacy:read" },
      { to: "/nursing",           label: "Nursing",          icon: Activity,       permission: "medical_record:create" },
      { to: "/wards",             label: "Wards & Beds",     icon: Bed,            permission: "admission:read" },
    ],
  },
  {
    label: "Operations",
    items: [
      { to: "/billing",                   label: "Billing",                  icon: CreditCard,  permission: "billing:read" },
      { to: "/approvals",                 label: "Approvals",                icon: ShieldCheck, permission: "audit:read" },
      { to: "/notifications",             label: "Notifications",            icon: Bell },
      { to: "/notifications/preferences", label: "Notification preferences", icon: Bell },
    ],
  },
  {
    label: "Administration",
    items: [
      { to: "/admin/users",           label: "Users",           icon: UserCog,     permission: "staff:read" },
      { to: "/admin/roles",           label: "Roles",           icon: ShieldCheck, permission: "role:manage" },
      { to: "/admin/departments",     label: "Departments",     icon: FileText,    permission: "department:manage" },
      { to: "/admin/audit",           label: "Audit Log",       icon: Activity,    permission: "audit:read" },
      { to: "/admin/security-events", label: "Security Events", icon: ShieldAlert, permission: "audit:read" },
      { to: "/admin/break-glass",     label: "Break-glass",     icon: ShieldAlert, permission: "audit:read" },
      { to: "/admin/settings",        label: "Settings",        icon: Settings,    permission: "hospital:manage" },
    ],
  },
  {
    label: "AI Automation",
    items: [
      { to: "/ai/dashboard",     label: "AI Dashboard",  icon: Brain,          permission: "audit:read" },
      { to: "/ai/workflows",     label: "Workflows",     icon: Workflow,       permission: "audit:read" },
      { to: "/ai/agents",        label: "Agents",        icon: Brain,          permission: "audit:read" },
      { to: "/ai/tools",         label: "Tools",         icon: Wrench,         permission: "audit:read" },
      { to: "/ai/conversations", label: "Conversations", icon: Bell,           permission: "audit:read" },
      { to: "/ai/alerts",        label: "Alert Rules",   icon: AlertTriangle,  permission: "audit:read" },
      { to: "/ai/integrations",  label: "Integrations",  icon: Plug,           permission: "audit:read" },
      { to: "/ai/prompts",       label: "Prompts",       icon: FileText,       permission: "audit:read" },
      { to: "/ai/evaluations",   label: "Evaluations",   icon: Activity,       permission: "audit:read" },
    ],
  },
];

export function canSeeItem(item, permissions) {
  if (!item.permission) return true;
  return permissions.includes(item.permission) || permissions.includes("*");
}