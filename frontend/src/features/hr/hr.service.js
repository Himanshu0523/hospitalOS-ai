import { apiClient } from "../../services/apiClient";

export const hrService = {
    employees: () => apiClient.get("/hr/employees").then((r) => r.data.data),
    createEmployee: (payload) => apiClient.post("/hr/employees", payload).then((r) => r.data.data),
    attendance: (params) => apiClient.get("/hr/attendance", { params }).then((r) => r.data.data),
    markAttendance: (payload) => apiClient.post("/hr/attendance", payload).then((r) => r.data.data),
    leaves: (params) => apiClient.get("/hr/leaves", { params }).then((r) => r.data.data),
    createLeave: (payload) => apiClient.post("/hr/leaves", payload).then((r) => r.data.data),
    decideLeave: (id, payload) => apiClient.post(`/hr/leaves/${id}/decide`, payload).then((r) => r.data.data),
};