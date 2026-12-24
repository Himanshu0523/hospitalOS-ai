import { apiClient } from "../../services/apiClient";

export const appointmentsService = {
  list: (params) => apiClient.get("/appointments", { params }).then((r) => r.data.data),
  get: (id) => apiClient.get(`/appointments/${id}`).then((r) => r.data.data),
  create: (payload) => apiClient.post("/appointments", payload).then((r) => r.data.data),
  cancel: (id, cancelReason) =>
    apiClient.post(`/appointments/${id}/cancel`, { cancelReason }).then((r) => r.data.data),
  reschedule: (id, appointmentDate) =>
    apiClient.post(`/appointments/${id}/reschedule`, { appointmentDate }).then((r) => r.data.data),
};

export const schedulesService = {
  list: (doctorId) =>
    apiClient.get("/doctor-schedules", { params: doctorId ? { doctorId } : {} }).then((r) => r.data.data.items || []),
  create: (payload) => apiClient.post("/doctor-schedules", payload).then((r) => r.data.data),
  remove: (id) => apiClient.delete(`/doctor-schedules/${id}`).then((r) => r.data.data),
};

export const usersService = {
  listDoctors: () =>
    apiClient.get("/users", { params: { roleName: "doctor", status: "active", limit: 100 } })
      .then((r) => r.data.data.items || []),
};