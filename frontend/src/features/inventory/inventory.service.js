import { apiClient } from "../../services/apiClient";

export const inventoryService = {
    items: (params) => apiClient.get("/inventory/items", { params }).then((r) => r.data.data),
    createItem: (payload) => apiClient.post("/inventory/items", payload).then((r) => r.data.data),
    movements: (params) => apiClient.get("/inventory/movements", { params }).then((r) => r.data.data),
    createMovement: (payload) => apiClient.post("/inventory/movements", payload).then((r) => r.data.data),
    suppliers: () => apiClient.get("/inventory/suppliers").then((r) => r.data.data),
    createSupplier: (payload) => apiClient.post("/inventory/suppliers", payload).then((r) => r.data.data),
    purchaseOrders: (params) => apiClient.get("/inventory/purchase-orders", { params }).then((r) => r.data.data),
    createPurchaseOrder: (payload) => apiClient.post("/inventory/purchase-orders", payload).then((r) => r.data.data),
    receivePurchaseOrder: (id) => apiClient.post(`/inventory/purchase-orders/${id}/receive`).then((r) => r.data.data),
};