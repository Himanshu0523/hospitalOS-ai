import { apiClient } from "../../services/apiClient";

export const invoicesService = {
  list: (params) => apiClient.get("/invoices", { params }).then((r) => r.data.data),
  get: (id) => apiClient.get(`/invoices/${id}`).then((r) => r.data.data),
  create: (payload) => apiClient.post("/invoices", payload).then((r) => r.data.data),
  addPayment: (id, payload) =>
    apiClient.post(`/invoices/${id}/payments`, payload).then((r) => r.data.data),
  refund: (id, payload) =>
    apiClient.post(`/invoices/${id}/refunds`, payload).then((r) => ({ ...r.data.data, _httpStatus: r.status })),
  generatePdf: (id) =>
    apiClient.post(`/documents/generate/invoice/${id}`).then((r) => r.data.data),
};

export const gatewayService = {
  createOrder: (invoiceId, amount, currency = "INR") =>
    apiClient.post("/invoices/gateway/orders", { invoiceId, amount, currency }).then((r) => r.data.data),
  verify: (payload) =>
    apiClient.post("/invoices/gateway/verify", payload).then((r) => r.data.data),
};

export const reconciliationService = {
  run: (from, to) =>
    apiClient.post("/invoices/reconciliation/run", { from, to }).then((r) => r.data.data),
  listRuns: () => apiClient.get("/invoices/reconciliation/runs").then((r) => r.data.data.items || []),
};