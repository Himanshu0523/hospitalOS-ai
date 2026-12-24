import { useEffect, useState } from "react";
import { apiClient } from "../../services/apiClient";

export function useDashboard() {
  const [state, setState] = useState({
    loading: true,
    error: null,
    overview: null,
    recentPatients: [],
    upcomingAppointments: [],
    pendingInvoices: [],
  });

  useEffect(() => {
    let alive = true;
    (async () => {
      setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const [overview, patients, appts, invoices] = await Promise.allSettled([
          apiClient.get("/analytics/overview"),
          apiClient.get("/patients", { params: { limit: 5 } }),
          apiClient.get("/appointments", { params: { status: "scheduled", limit: 5 } }),
          apiClient.get("/invoices", { params: { status: "issued", limit: 5 } }),
        ]);
        if (!alive) return;
        setState({
          loading: false,
          error: null,
          overview: overview.status === "fulfilled" ? overview.value.data.data : null,
          recentPatients: patients.status === "fulfilled" ? patients.value.data.data.items || [] : [],
          upcomingAppointments: appts.status === "fulfilled" ? appts.value.data.data.items || [] : [],
          pendingInvoices: invoices.status === "fulfilled" ? invoices.value.data.data.items || [] : [],
        });
      } catch (err) {
        if (alive) setState((s) => ({ ...s, loading: false, error: err.message }));
      }
    })();
    return () => { alive = false; };
  }, []);

  return state;
}