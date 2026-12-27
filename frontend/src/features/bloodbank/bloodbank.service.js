import { apiClient } from "../../services/apiClient";

export const bloodbankService = {
  summary: () => apiClient.get("/bloodbank/summary").then((r) => r.data.data.summary),
  listDonors: () => apiClient.get("/bloodbank/donors").then((r) => r.data.data.items),
  registerDonor: (payload) => apiClient.post("/bloodbank/donors", payload).then((r) => r.data.data),
  listUnits: (params) => apiClient.get("/bloodbank/units", { params }).then((r) => r.data.data.items),
  addUnit: (payload) => apiClient.post("/bloodbank/units", payload).then((r) => r.data.data),
  reserveUnit: (id, patientId) => apiClient.post(`/bloodbank/units/${id}/reserve`, { patientId }).then((r) => r.data.data),
  issueUnit: (id, patientId) => apiClient.post(`/bloodbank/units/${id}/issue`, { patientId }).then((r) => r.data.data),
};
