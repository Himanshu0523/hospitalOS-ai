import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Truck, Loader2, Plus, Navigation } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { ambulanceService } from "./ambulance.service";
import PatientPicker from "../appointments/components/PatientPicker";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const AMB_TYPES = ["basic", "advanced_life_support", "patient_transport", "neonatal"];
const TRIP_TYPES = ["pickup", "drop", "transfer"];
const AMB_STATUS_STYLES = {
  available: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  on_trip: "bg-amber-50 text-amber-700 ring-amber-200",
  maintenance: "bg-slate-100 text-slate-600 ring-slate-200",
  out_of_service: "bg-red-50 text-red-700 ring-red-200",
};
const TRIP_STATUS_STYLES = {
  requested: "bg-slate-100 text-slate-700 ring-slate-200",
  dispatched: "bg-blue-50 text-blue-700 ring-blue-200",
  en_route: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  picked_up: "bg-amber-50 text-amber-700 ring-amber-200",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  cancelled: "bg-red-50 text-red-700 ring-red-200",
};

export default function AmbulancePage() {
  const canCreate = useSelector(selectHasPermission("admission:create"));

  const [tab, setTab] = useState("trips");
  const [ambulances, setAmbulances] = useState([]);
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [ambStatus, setAmbStatus] = useState("");
  const [tripStatus, setTripStatus] = useState("");

  const [showAmbModal, setShowAmbModal] = useState(false);
  const [ambForm, setAmbForm] = useState({
    registrationNumber: "",
    type: "basic",
    driverName: "",
    driverPhone: "",
    capacity: "2",
  });

  const [showTripModal, setShowTripModal] = useState(false);
  const [tripForm, setTripForm] = useState({
    ambulanceId: "",
    patientId: "",
    tripType: "pickup",
    pickupAddress: "",
    dropAddress: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [a, t] = await Promise.all([
        ambulanceService.listAmbulances(ambStatus ? { status: ambStatus } : undefined),
        ambulanceService.listTrips(tripStatus ? { status: tripStatus } : undefined),
      ]);
      setAmbulances(a || []);
      setTrips(t || []);
    } catch (e) {
      setError(e.response?.data?.error?.message || "Failed to load ambulance data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [ambStatus, tripStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRegisterAmbulance = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await ambulanceService.registerAmbulance({
        registrationNumber: ambForm.registrationNumber,
        type: ambForm.type,
        driverName: ambForm.driverName || undefined,
        driverPhone: ambForm.driverPhone || undefined,
        capacity: Number(ambForm.capacity) || 2,
      });
      setShowAmbModal(false);
      setAmbForm({ registrationNumber: "", type: "basic", driverName: "", driverPhone: "", capacity: "2" });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.error?.message || "Failed to register ambulance");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateTrip = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await ambulanceService.createTrip({
        ambulanceId: tripForm.ambulanceId || undefined,
        patientId: tripForm.patientId || undefined,
        tripType: tripForm.tripType,
        pickupAddress: tripForm.pickupAddress,
        dropAddress: tripForm.dropAddress || undefined,
      });
      setShowTripModal(false);
      setTripForm({ ambulanceId: "", patientId: "", tripType: "pickup", pickupAddress: "", dropAddress: "" });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.error?.message || "Failed to dispatch trip");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (tripId, nextStatus) => {
    setError("");
    try {
      await ambulanceService.updateTripStatus(tripId, nextStatus);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.error?.message || "Failed to update trip status");
    }
  };

  const availableAmbulances = ambulances.filter((a) => a.status === "available");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Ambulance &amp; Dispatch</h1>
          <p className="text-xs text-slate-500">
            {availableAmbulances.length} available / {ambulances.length} fleet · {trips.length} trips
          </p>
        </div>
        {canCreate && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAmbModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" /> Register Ambulance
            </button>
            <button
              type="button"
              onClick={() => setShowTripModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--hos-primary)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--hos-primary-dark)]"
            >
              <Navigation className="h-4 w-4" /> Dispatch Trip
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("trips")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-medium ${
              tab === "trips" ? "bg-[var(--hos-primary)] text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Trips ({trips.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("fleet")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-medium ${
              tab === "fleet" ? "bg-[var(--hos-primary)] text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Fleet ({ambulances.length})
          </button>
        </div>

        {tab === "trips" ? (
          <select
            value={tripStatus}
            onChange={(e) => setTripStatus(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none"
          >
            <option value="">All trip statuses</option>
            <option value="requested">Requested</option>
            <option value="dispatched">Dispatched</option>
            <option value="en_route">En route</option>
            <option value="picked_up">Picked up</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        ) : (
          <select
            value={ambStatus}
            onChange={(e) => setAmbStatus(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none"
          >
            <option value="">All fleet statuses</option>
            <option value="available">Available</option>
            <option value="on_trip">On trip</option>
            <option value="maintenance">Maintenance</option>
            <option value="out_of_service">Out of service</option>
          </select>
        )}
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200/70">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading...
          </div>
        ) : tab === "trips" ? (
          trips.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              <Navigation className="mx-auto mb-2 h-8 w-8 text-slate-300" />
              No ambulance trips found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Trip #</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Pickup</th>
                    <th className="px-4 py-3">Drop</th>
                    <th className="px-4 py-3">Status</th>
                    {canCreate && <th className="px-4 py-3 text-right">Update</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {trips.map((t) => (
                    <tr key={t._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-medium text-slate-900">{t.tripNumber}</td>
                      <td className="px-4 py-3 capitalize text-slate-600">{t.tripType}</td>
                      <td className="px-4 py-3 text-slate-700 max-w-xs truncate">{t.pickupAddress || "—"}</td>
                      <td className="px-4 py-3 text-slate-500 max-w-xs truncate">{t.dropAddress || "—"}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${TRIP_STATUS_STYLES[t.status] || "bg-slate-100 text-slate-700"}`}>
                          {t.status?.replace(/_/g, " ")}
                        </span>
                      </td>
                      {canCreate && (
                        <td className="px-4 py-3 text-right space-x-2">
                          {t.status === "dispatched" && (
                            <button type="button" onClick={() => handleStatusChange(t._id, "en_route")} className="text-xs font-medium text-indigo-600 hover:underline">En route</button>
                          )}
                          {t.status === "en_route" && (
                            <button type="button" onClick={() => handleStatusChange(t._id, "picked_up")} className="text-xs font-medium text-amber-700 hover:underline">Picked up</button>
                          )}
                          {["requested", "dispatched", "en_route", "picked_up"].includes(t.status) && (
                            <>
                              <button type="button" onClick={() => handleStatusChange(t._id, "completed")} className="text-xs font-medium text-emerald-700 hover:underline">Complete</button>
                              <button type="button" onClick={() => handleStatusChange(t._id, "cancelled")} className="text-xs font-medium text-red-600 hover:underline">Cancel</button>
                            </>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : ambulances.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            <Truck className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            No ambulances registered yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Reg #</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Driver</th>
                  <th className="px-4 py-3">Capacity</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ambulances.map((a) => (
                  <tr key={a._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-medium text-slate-900">{a.registrationNumber}</td>
                    <td className="px-4 py-3 text-slate-600 capitalize">{a.type?.replace(/_/g, " ")}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {a.driverName || "—"} {a.driverPhone ? `(${a.driverPhone})` : ""}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{a.capacity}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${AMB_STATUS_STYLES[a.status] || "bg-slate-100 text-slate-700"}`}>
                        {a.status?.replace(/_/g, " ")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Register Ambulance Modal */}
      {showAmbModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <form onSubmit={handleRegisterAmbulance} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">Register Ambulance</h2>
            <Field label="Registration number" htmlFor="regNum">
              <TextInput id="regNum" required placeholder="KA-01-AB-1234" value={ambForm.registrationNumber} onChange={(e) => setAmbForm({ ...ambForm, registrationNumber: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Type" htmlFor="ambType">
                <select id="ambType" value={ambForm.type} onChange={(e) => setAmbForm({ ...ambForm, type: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                  {AMB_TYPES.map((t) => <option key={t} value={t}>{t.replace(/_/g, " ")}</option>)}
                </select>
              </Field>
              <Field label="Capacity" htmlFor="ambCap">
                <TextInput id="ambCap" type="number" min="1" max="10" value={ambForm.capacity} onChange={(e) => setAmbForm({ ...ambForm, capacity: e.target.value })} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Driver name" htmlFor="drvName">
                <TextInput id="drvName" value={ambForm.driverName} onChange={(e) => setAmbForm({ ...ambForm, driverName: e.target.value })} />
              </Field>
              <Field label="Driver phone" htmlFor="drvPhone">
                <TextInput id="drvPhone" value={ambForm.driverPhone} onChange={(e) => setAmbForm({ ...ambForm, driverPhone: e.target.value })} />
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAmbModal(false)} className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
              <SubmitButton loading={submitting} type="submit">Register</SubmitButton>
            </div>
          </form>
        </div>
      )}

      {/* Dispatch Trip Modal */}
      {showTripModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <form onSubmit={handleCreateTrip} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">Dispatch Ambulance Trip</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Ambulance (optional)" htmlFor="tripAmb">
                <select id="tripAmb" value={tripForm.ambulanceId} onChange={(e) => setTripForm({ ...tripForm, ambulanceId: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                  <option value="">Unassigned (request)</option>
                  {availableAmbulances.map((a) => (
                    <option key={a._id} value={a._id}>{a.registrationNumber} ({a.type})</option>
                  ))}
                </select>
              </Field>
              <Field label="Trip type" htmlFor="tripType">
                <select id="tripType" value={tripForm.tripType} onChange={(e) => setTripForm({ ...tripForm, tripType: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                  {TRIP_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </Field>
            </div>
            <PatientPicker value={tripForm.patientId} onChange={(v) => setTripForm({ ...tripForm, patientId: v })} />
            <Field label="Pickup address" htmlFor="pickupAddr">
              <TextInput id="pickupAddr" required value={tripForm.pickupAddress} onChange={(e) => setTripForm({ ...tripForm, pickupAddress: e.target.value })} />
            </Field>
            <Field label="Drop address (optional)" htmlFor="dropAddr">
              <TextInput id="dropAddr" value={tripForm.dropAddress} onChange={(e) => setTripForm({ ...tripForm, dropAddress: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowTripModal(false)} className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
              <SubmitButton loading={submitting} type="submit">Dispatch</SubmitButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
