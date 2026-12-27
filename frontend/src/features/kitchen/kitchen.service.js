import { apiClient } from "../../services/apiClient";

export const kitchenService = {
  listDietOrders: (params) => apiClient.get("/kitchen/diet-orders", { params }).then((r) => r.data.data.items),
  createDietOrder: (payload) => apiClient.post("/kitchen/diet-orders", payload).then((r) => r.data.data),
  updateMealStatus: (id, meal, status) =>
    apiClient.post(`/kitchen/diet-orders/${id}/meals/${meal}/status`, { status }).then((r) => r.data.data),
};
