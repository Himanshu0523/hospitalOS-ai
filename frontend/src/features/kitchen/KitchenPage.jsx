import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Utensils, Loader2, Plus } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { kitchenService } from "./kitchen.service";
import PatientPicker from "../appointments/components/PatientPicker";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const DIET_TYPES = [
  "regular",
  "diabetic",
  "low_sodium",
  "low_fat",
  "renal",
  "liquid",
  "soft",
  "npo",
  "enteral",
  "parenteral",
];
const MEALS = ["breakfast", "lunch", "dinner", "snack"];
const MEAL_STATUS_STYLES = {
  scheduled: "bg-slate-100 text-slate-700 ring-slate-200",
  prepared: "bg-amber-50 text-amber-700 ring-amber-200",
  delivered: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  skipped: "bg-red-50 text-red-700 ring-red-200",
};

export default function KitchenPage() {
  const canCreate = useSelector(selectHasPermission("medical_record:create"));

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    patientId: "",
    dietType: "regular",
    allergies: "",
    preferences: "",
    selectedMeals: ["breakfast", "lunch", "dinner"],
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const loadOrders = async () => {
    setLoading(true);
    setError("");
    try {
      const items = await kitchenService.listDietOrders(statusFilter ? { status: statusFilter } : undefined);
      setOrders(items || []);
    } catch (e) {
      setError(e.response?.data?.error?.message || "Failed to load diet orders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleMeal = (m) => {
    setForm((prev) => ({
      ...prev,
      selectedMeals: prev.selectedMeals.includes(m)
        ? prev.selectedMeals.filter((x) => x !== m)
        : [...prev.selectedMeals, m],
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.patientId || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await kitchenService.createDietOrder({
        patientId: form.patientId,
        dietType: form.dietType,
        allergies: form.allergies ? form.allergies.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
        preferences: form.preferences ? form.preferences.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
        mealSchedule: form.selectedMeals.map((meal) => ({ meal, items: [], status: "scheduled" })),
        notes: form.notes || undefined,
      });
      setShowModal(false);
      setForm({
        patientId: "",
        dietType: "regular",
        allergies: "",
        preferences: "",
        selectedMeals: ["breakfast", "lunch", "dinner"],
        notes: "",
      });
      await loadOrders();
    } catch (err) {
      setError(err.response?.data?.error?.message || "Failed to create diet order");
    } finally {
      setSubmitting(false);
    }
  };

  const handleMealStatus = async (orderId, meal, status) => {
    setError("");
    try {
      await kitchenService.updateMealStatus(orderId, meal, status);
      await loadOrders();
    } catch (err) {
      setError(err.response?.data?.error?.message || "Failed to update meal status");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Kitchen &amp; Diet Orders</h1>
          <p className="text-xs text-slate-500">{orders.length} diet orders</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none"
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="stopped">Stopped</option>
          </select>
          {canCreate && (
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--hos-primary)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--hos-primary-dark)]"
            >
              <Plus className="h-4 w-4" /> New Diet Order
            </button>
          )}
        </div>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="space-y-3">
        {loading ? (
          <div className="flex items-center justify-center rounded-2xl bg-white py-12 text-slate-500 ring-1 ring-slate-200/70">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading diet orders...
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl bg-white py-12 text-center text-sm text-slate-500 ring-1 ring-slate-200/70">
            <Utensils className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            No diet orders found.
          </div>
        ) : (
          orders.map((o) => (
            <div key={o._id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/70 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-semibold text-slate-900 capitalize">
                    {o.dietType?.replace(/_/g, " ")} Diet
                  </span>
                  <span className="ml-2 text-xs text-slate-500">Patient ID: {String(o.patientId)}</span>
                </div>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 ring-1 ring-blue-200">
                  {o.status}
                </span>
              </div>

              {(o.allergies?.length > 0 || o.notes) && (
                <div className="text-xs text-slate-600 space-x-3">
                  {o.allergies?.length > 0 && (
                    <span className="text-red-600 font-medium">Allergies: {o.allergies.join(", ")}</span>
                  )}
                  {o.notes && <span>Notes: {o.notes}</span>}
                </div>
              )}

              {o.mealSchedule?.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {o.mealSchedule.map((m) => (
                    <div key={m.meal} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
                      <div>
                        <p className="text-xs font-medium capitalize text-slate-800">{m.meal}</p>
                        <span className={`mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ${MEAL_STATUS_STYLES[m.status] || "bg-slate-100"}`}>
                          {m.status}
                        </span>
                      </div>
                      {canCreate && (
                        <div className="flex flex-col gap-1 text-[11px]">
                          {m.status === "scheduled" && (
                            <button type="button" onClick={() => handleMealStatus(o._id, m.meal, "prepared")} className="text-amber-700 hover:underline">Prepare</button>
                          )}
                          {(m.status === "scheduled" || m.status === "prepared") && (
                            <>
                              <button type="button" onClick={() => handleMealStatus(o._id, m.meal, "delivered")} className="text-emerald-700 hover:underline">Deliver</button>
                              <button type="button" onClick={() => handleMealStatus(o._id, m.meal, "skipped")} className="text-red-600 hover:underline">Skip</button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <form onSubmit={handleCreate} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">New Diet Order</h2>
            <PatientPicker value={form.patientId} onChange={(v) => setForm({ ...form, patientId: v })} />
            <Field label="Diet type" htmlFor="dietType">
              <select
                id="dietType"
                value={form.dietType}
                onChange={(e) => setForm({ ...form, dietType: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {DIET_TYPES.map((t) => (
                  <option key={t} value={t}>{t.replace(/_/g, " ")}</option>
                ))}
              </select>
            </Field>
            <div>
              <p className="mb-1.5 text-xs font-medium text-slate-700">Meal schedule</p>
              <div className="flex flex-wrap gap-2">
                {MEALS.map((m) => (
                  <label key={m} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs capitalize">
                    <input
                      type="checkbox"
                      checked={form.selectedMeals.includes(m)}
                      onChange={() => toggleMeal(m)}
                    />
                    {m}
                  </label>
                ))}
              </div>
            </div>
            <Field label="Allergies (comma-separated)" htmlFor="dietAllergies">
              <TextInput id="dietAllergies" placeholder="peanuts, lactose" value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} />
            </Field>
            <Field label="Notes (optional)" htmlFor="dietNotes">
              <TextInput id="dietNotes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
              <SubmitButton loading={submitting} type="submit">Create Order</SubmitButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
