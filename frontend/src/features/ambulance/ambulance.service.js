import { apiClient } from "../../services/apiClient";

export const ambulanceService = {
  listAmbulances: (params) => apiClient.get("/ambulance/ambulances", { params }).then((r) => r.data.data.items),
  registerAmbulance: (payload) => apiClient.post("/ambulance/ambulances", payload).then((r) => r.data.data),
  listTrips: (params) => apiClient.get("/ambulance/trips", { params }).then((r) => r.data.data.items),
  createTrip: (payload) => apiClient.post("/ambulance/trips", payload).then((r) => r.data.data),
  updateTripStatus: (id, status) => apiClient.post(`/ambulance/trips/${id}/status`, { status }).then((r) => r.data.data),
};
