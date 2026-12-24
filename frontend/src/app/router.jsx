import { Routes, Route, Navigate } from "react-router-dom";
import { useSelector } from "react-redux";
import LoginPage from "../features/auth/pages/LoginPage";
import RegisterPage from "../features/auth/pages/RegisterPage";
import ForgotPasswordPage from "../features/auth/pages/ForgotPasswordPage";
import ResetPasswordPage from "../features/auth/pages/ResetPasswordPage";
import VerifyEmailPage from "../features/auth/pages/VerifyEmailPage";
import MfaPage from "../features/auth/pages/MfaPage";
import UnauthorizedPage from "../features/auth/pages/UnauthorizedPage";
import NotFoundPage from "../features/auth/pages/NotFoundPage";
import ProtectedRoute from "../features/auth/ProtectedRoute";
import { selectIsAuthed } from "../features/auth/authSlice";
import AppLayout from "../layouts/AppLayout";
import DashboardPage from "../features/dashboard/DashboardPage";
import PlaceholderPage from "../features/dashboard/PlaceholderPage";

// F2: Patients
import PatientsListPage from "../features/patients/PatientsListPage";
import PatientDetailPage from "../features/patients/PatientDetailPage";
import PatientCreateEditPage from "../features/patients/PatientCreateEditPage";

// F3: Appointments & Doctor Schedules
import AppointmentsListPage from "../features/appointments/AppointmentsListPage";
import AppointmentCreatePage from "../features/appointments/AppointmentCreatePage";
import AppointmentDetailPage from "../features/appointments/AppointmentDetailPage";
import DoctorSchedulesPage from "../features/appointments/DoctorSchedulesPage";

// F4: Clinical (OPD, Encounters, Prescriptions)
import OPDQueuePage from "../features/clinical/OPDQueuePage";
import OPDCheckinPage from "../features/clinical/OPDCheckinPage";
import EncounterPage from "../features/clinical/EncounterPage";
import EncounterHistoryPage from "../features/clinical/EncounterHistoryPage";
import PrescriptionsListPage from "../features/clinical/PrescriptionsListPage";
import PrescriptionCreatePage from "../features/clinical/PrescriptionCreatePage";
import PrescriptionDetailPage from "../features/clinical/PrescriptionDetailPage";

// F5: Billing
import InvoicesListPage from "../features/billing/InvoicesListPage";
import InvoiceCreatePage from "../features/billing/InvoiceCreatePage";
import InvoiceDetailPage from "../features/billing/InvoiceDetailPage";
import ReconciliationPage from "../features/billing/ReconciliationPage";

// F6: Approvals & Notifications
import ApprovalsListPage from "../features/approvals/ApprovalsListPage";
import ApprovalDetailPage from "../features/approvals/ApprovalDetailPage";
import NotificationsPage from "../features/notifications/NotificationsPage";
import NotificationPreferencesPage from "../features/notifications/NotificationPreferencesPage";

// F7: Admin
import UsersListPage from "../features/admin/UsersListPage";
import UserDetailPage from "../features/admin/UserDetailPage";
import RolesPage from "../features/admin/RolesPage";
import DepartmentsPage from "../features/admin/DepartmentsPage";
import AuditLogPage from "../features/admin/AuditLogPage";
import SecurityEventsPage from "../features/admin/SecurityEventsPage";
import BreakGlassReviewPage from "../features/admin/BreakGlassReviewPage";

import AIDashboardPage from "../features/ai/AIDashboardPage";
import WorkflowsListPage from "../features/ai/WorkflowsListPage";
import WorkflowBuilderPage from "../features/ai/WorkflowBuilderPage";
import WorkflowExecutionsPage from "../features/ai/WorkflowExecutionsPage";
import ExecutionDetailPage from "../features/ai/ExecutionDetailPage";
import AgentsPage from "../features/ai/AgentsPage";
import ToolsPage from "../features/ai/ToolsPage";
import ConversationsPage from "../features/ai/ConversationsPage";
import ConversationDetailPage from "../features/ai/ConversationDetailPage";
import AlertsPage from "../features/ai/AlertsPage";
import IntegrationsPage from "../features/ai/IntegrationsPage";
import PromptsPage from "../features/ai/PromptsPage";
import EvaluationsPage from "../features/ai/EvaluationsPage";

function PublicOnly({ children }) {
  const isAuthed = useSelector(selectIsAuthed);
  return isAuthed ? <Navigate to="/dashboard" replace /> : children;
}

function P({ title }) {
  return (
    <ProtectedRoute>
      <PlaceholderPage title={title} />
    </ProtectedRoute>
  );
}

export default function AppRouter() {
  return (
    <Routes>
      {/* Public auth routes */}
      <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
      <Route path="/forgot-password" element={<PublicOnly><ForgotPasswordPage /></PublicOnly>} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/mfa" element={<MfaPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      {/* Authenticated app shell */}
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />

        {/* Patients */}
        <Route path="/patients" element={<PatientsListPage />} />
        <Route path="/patients/new" element={<PatientCreateEditPage />} />
        <Route path="/patients/:id" element={<PatientDetailPage />} />
        <Route path="/patients/:id/edit" element={<PatientCreateEditPage />} />

        {/* Appointments & Schedules */}
        <Route path="/appointments" element={<AppointmentsListPage />} />
        <Route path="/appointments/new" element={<AppointmentCreatePage />} />
        <Route path="/appointments/:id" element={<AppointmentDetailPage />} />
        <Route path="/doctor-schedules" element={<DoctorSchedulesPage />} />

        {/* Clinical Core */}
        <Route path="/opd" element={<OPDQueuePage />} />
        <Route path="/opd/checkin" element={<OPDCheckinPage />} />
        <Route path="/encounters/new" element={<EncounterPage />} />
        <Route path="/encounters/:id/history" element={<EncounterHistoryPage />} />
        <Route path="/prescriptions" element={<PrescriptionsListPage />} />
        <Route path="/prescriptions/new" element={<PrescriptionCreatePage />} />
        <Route path="/prescriptions/:id" element={<PrescriptionDetailPage />} />

        {/* Remaining Placeholders */}
        <Route path="/laboratory" element={<P title="Laboratory" />} />
        <Route path="/radiology" element={<P title="Radiology" />} />
        <Route path="/admissions" element={<P title="Admissions" />} />

        {/* Billing */}
        <Route path="/billing" element={<InvoicesListPage />} />
        <Route path="/billing/new" element={<InvoiceCreatePage />} />
        <Route path="/billing/reconciliation" element={<ReconciliationPage />} />
        <Route path="/billing/:id" element={<InvoiceDetailPage />} />

        {/* Approvals & Notifications */}
        <Route path="/approvals" element={<ApprovalsListPage />} />
        <Route path="/approvals/:id" element={<ApprovalDetailPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/notifications/preferences" element={<NotificationPreferencesPage />} />

        {/* Admin */}
        <Route path="/admin/users" element={<UsersListPage />} />
        <Route path="/admin/users/:id" element={<UserDetailPage />} />
        <Route path="/admin/roles" element={<RolesPage />} />
        <Route path="/admin/departments" element={<DepartmentsPage />} />
        <Route path="/admin/audit" element={<AuditLogPage />} />
        <Route path="/admin/security-events" element={<SecurityEventsPage />} />
        <Route path="/admin/break-glass" element={<BreakGlassReviewPage />} />
        <Route path="/admin/settings" element={<P title="Settings" />} />

        {/* AI Automation */}
        <Route path="/ai/dashboard" element={<AIDashboardPage />} />
        <Route path="/ai/workflows" element={<WorkflowsListPage />} />
        <Route path="/ai/workflows/new" element={<WorkflowBuilderPage />} />
        <Route path="/ai/workflows/:id" element={<WorkflowBuilderPage />} />
        <Route path="/ai/workflows/:id/executions" element={<WorkflowExecutionsPage />} />
        <Route path="/ai/executions/:id" element={<ExecutionDetailPage />} />
        <Route path="/ai/agents" element={<AgentsPage />} />
        <Route path="/ai/tools" element={<ToolsPage />} />
        <Route path="/ai/conversations" element={<ConversationsPage />} />
        <Route path="/ai/conversations/:id" element={<ConversationDetailPage />} />
        <Route path="/ai/alerts" element={<AlertsPage />} />
        <Route path="/ai/integrations" element={<IntegrationsPage />} />
        <Route path="/ai/prompts" element={<PromptsPage />} />
        <Route path="/ai/evaluations" element={<EvaluationsPage />} />      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}