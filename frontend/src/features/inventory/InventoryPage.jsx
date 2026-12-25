import { useEffect, useState } from "react";
import { Loader2, Package, Plus, ArrowDownUp, Truck, ClipboardList } from "lucide-react";
import { inventoryService } from "./inventory.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const TABS = [
  { id: "items", label: "Items", icon: Package },
  { id: "movements", label: "Movements", icon: ArrowDownUp },
  { id: "suppliers", label: "Suppliers", icon: Truck },
  { id: "purchase-orders", label: "Purchase Orders", icon: ClipboardList },
];

export default function InventoryPage() {
  const [tab, setTab] = useState("items");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Inventory</h1>
        <p className="text-sm text-slate-600 mt-1">Consumables, suppliers, and purchase orders.</p>
      </div>

      <div className="border-b border-slate-200 flex gap-1 overflow-x-auto">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={[
                "inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition",
                tab === t.id ? "border-[var(--hos-primary)] text-[var(--hos-primary)]" : "border-transparent text-slate-600 hover:text-slate-900",
              ].join(" ")}>
              <Icon className="h-4 w-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "items" && <ItemsTab />}
      {tab === "movements" && <MovementsTab />}
      {tab === "suppliers" && <SuppliersTab />}
      {tab === "purchase-orders" && <PurchaseOrdersTab />}
    </div>
  );
}

// ----- Items Tab -----
function ItemsTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [lowStock, setLowStock] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ code: "", name: "", category: "consumable", unit: "box", stock: 0, reorderLevel: 10, unitCost: 0 });
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true); setError("");
    inventoryService.items({ search: search || undefined, lowStock: lowStock || undefined })
      .then((d) => setItems(d.items || []))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [search, lowStock]); // eslint-disable-line

  const create = async () => {
    setSaving(true); setError("");
    try {
      await inventoryService.createItem({ ...form, code: form.code.toUpperCase(), stock: Number(form.stock), reorderLevel: Number(form.reorderLevel), unitCost: Number(form.unitCost) });
      setShowCreate(false);
      setForm({ code: "", name: "", category: "consumable", unit: "box", stock: 0, reorderLevel: 10, unitCost: 0 });
      load();
    } catch (e) { setError(e.response?.data?.error?.message || "Create failed"); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search items..."
          className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)] min-h-[44px]" />
        <div className="flex gap-2 items-center">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 flex-1">
            <input type="checkbox" checked={lowStock} onChange={(e) => setLowStock(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
            Low stock
          </label>
          <button onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--hos-primary)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
            <Plus className="h-3.5 w-3.5" /> New
          </button>
        </div>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {showCreate && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Code *" htmlFor="ic"><TextInput id="ic" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="GLOVE-M" /></Field>
            <Field label="Name *" htmlFor="in"><TextInput id="in" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nitrile Gloves" /></Field>
            <Field label="Category" htmlFor="icat">
              <select id="icat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                {["consumable", "equipment", "linen", "stationery", "other"].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Unit" htmlFor="iu"><TextInput id="iu" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="box" /></Field>
            <Field label="Stock" htmlFor="is"><TextInput id="is" type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></Field>
            <Field label="Reorder level" htmlFor="irl"><TextInput id="irl" type="number" value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} /></Field>
            <Field label="Unit cost (₹)" htmlFor="iuc"><TextInput id="iuc" type="number" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowCreate(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium min-h-[44px]">Cancel</button>
            <div className="min-w-[140px]"><SubmitButton loading={saving} onClick={create} type="button">Create</SubmitButton></div>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : items.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">No inventory items.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="text-left px-4 py-2">Item</th>
                <th className="text-left px-4 py-2 hidden md:table-cell">Category</th>
                <th className="text-right px-4 py-2">Stock</th>
                <th className="text-right px-4 py-2 hidden lg:table-cell">Reorder</th>
                <th className="text-right px-4 py-2 hidden lg:table-cell">Unit cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((it) => {
                const low = (it.stock ?? 0) <= (it.reorderLevel ?? 0);
                return (
                  <tr key={it._id}>
                    <td className="px-4 py-2">
                      <p className="font-medium text-slate-900">{it.name}</p>
                      <p className="text-xs text-slate-500 font-mono">{it.code}</p>
                    </td>
                    <td className="px-4 py-2 hidden md:table-cell text-slate-600 capitalize">{it.category}</td>
                    <td className={`px-4 py-2 text-right font-medium ${low ? "text-[var(--hos-error-fg)]" : "text-slate-900"}`}>{it.stock} {it.unit}</td>
                    <td className="px-4 py-2 text-right hidden lg:table-cell text-slate-600">{it.reorderLevel}</td>
                    <td className="px-4 py-2 text-right hidden lg:table-cell text-slate-700">₹{Number(it.unitCost || 0).toFixed(2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ----- Movements Tab -----
function MovementsTab() {
  const [items, setItems] = useState([]);
  const [inventoryItems, setInventoryItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ itemId: "", type: "in", quantity: 0, reason: "" });
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([inventoryService.movements(), inventoryService.items()])
      .then(([m, it]) => { setItems(m.items || []); setInventoryItems(it.items || []); })
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const create = async () => {
    if (!form.itemId) { setError("Select an item"); return; }
    setSaving(true); setError("");
    try {
      await inventoryService.createMovement({ ...form, quantity: Number(form.quantity) });
      setShowCreate(false);
      setForm({ itemId: "", type: "in", quantity: 0, reason: "" });
      load();
    } catch (e) { setError(e.response?.data?.error?.message || "Create failed"); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1 rounded-xl bg-[var(--hos-primary)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
          <Plus className="h-3.5 w-3.5" /> Record movement
        </button>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {showCreate && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Field label="Item *" htmlFor="mi">
              <select id="mi" value={form.itemId} onChange={(e) => setForm({ ...form, itemId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                <option value="">Select item</option>
                {inventoryItems.map((it) => <option key={it._id} value={it._id}>{it.name} ({it.code})</option>)}
              </select>
            </Field>
            <Field label="Type" htmlFor="mt">
              <select id="mt" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                <option value="in">IN (receive)</option>
                <option value="out">OUT (consume)</option>
                <option value="adjustment">Adjustment</option>
              </select>
            </Field>
            <Field label="Quantity *" htmlFor="mq"><TextInput id="mq" type="number" min={1} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></Field>
            <Field label="Reason *" htmlFor="mr"><TextInput id="mr" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Ward consumption" /></Field>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowCreate(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium min-h-[44px]">Cancel</button>
            <div className="min-w-[140px]"><SubmitButton loading={saving} onClick={create} type="button">Record</SubmitButton></div>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : items.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">No stock movements.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((m) => (
              <li key={m._id} className="px-4 py-3 flex justify-between flex-wrap gap-2">
                <div>
                  <p className="text-sm font-medium text-slate-900">{m.itemId?.name || "Item"} <span className="text-xs text-slate-500 font-mono">{m.itemId?.code}</span></p>
                  <p className="text-xs text-slate-600">{m.reason}{m.reference ? ` · ${m.reference}` : ""}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-sm font-semibold ${m.type === "in" ? "text-[var(--hos-success-fg)]" : m.type === "out" ? "text-[var(--hos-error-fg)]" : "text-slate-700"}`}>
                    {m.type === "in" ? "+" : m.type === "out" ? "−" : ""}{m.quantity}
                  </span>
                  <span className="text-xs text-slate-500">{m.createdAt ? new Date(m.createdAt).toLocaleString() : ""}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// ----- Suppliers Tab -----
function SuppliersTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", contactPerson: "", phone: "", email: "", address: "", gstin: "" });
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    inventoryService.suppliers()
      .then((d) => setItems(d.items || []))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const create = async () => {
    setSaving(true); setError("");
    try {
      await inventoryService.createSupplier(form);
      setShowCreate(false);
      setForm({ name: "", contactPerson: "", phone: "", email: "", address: "", gstin: "" });
      load();
    } catch (e) { setError(e.response?.data?.error?.message || "Create failed"); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1 rounded-xl bg-[var(--hos-primary)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
          <Plus className="h-3.5 w-3.5" /> New supplier
        </button>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {showCreate && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Name *" htmlFor="sn"><TextInput id="sn" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Contact person" htmlFor="scp"><TextInput id="scp" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} /></Field>
            <Field label="Phone" htmlFor="sph"><TextInput id="sph" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="Email" htmlFor="sem"><TextInput id="sem" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="Address" htmlFor="sad"><TextInput id="sad" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
            <Field label="GSTIN" htmlFor="sgs"><TextInput id="sgs" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowCreate(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium min-h-[44px]">Cancel</button>
            <div className="min-w-[140px]"><SubmitButton loading={saving} onClick={create} type="button">Create</SubmitButton></div>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : items.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">No suppliers.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((s) => (
              <li key={s._id} className="px-4 py-3">
                <p className="text-sm font-medium text-slate-900">{s.name}</p>
                <p className="text-xs text-slate-600">{s.contactPerson} · {s.phone} · {s.email}</p>
                {s.gstin && <p className="text-xs text-slate-500 font-mono mt-0.5">GSTIN: {s.gstin}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// ----- Purchase Orders Tab -----
function PurchaseOrdersTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = () => {
    setLoading(true);
    inventoryService.purchaseOrders()
      .then((d) => setItems(d.items || []))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const receive = async (id) => {
    if (!confirm("Mark this PO as received and add stock?")) return;
    setBusyId(id); setError("");
    try { await inventoryService.receivePurchaseOrder(id); load(); }
    catch (e) { setError(e.response?.data?.error?.message || "Receive failed"); }
    finally { setBusyId(null); }
  };

  return (
    <div className="space-y-4">
      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : items.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">No purchase orders. Create via API or backend.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((po) => (
              <li key={po._id} className="px-4 py-3 flex items-center justify-between flex-wrap gap-2">
                <div>
                  <p className="text-sm font-medium text-slate-900 font-mono">{po.poNumber}</p>
                  <p className="text-xs text-slate-500">
                    {po.supplierId?.name || "Supplier"} · {(po.items || []).length} lines · ₹{Number(po.totalAmount || 0).toFixed(2)}
                  </p>
                  {po.expectedDelivery && <p className="text-xs text-slate-500">Expected: {new Date(po.expectedDelivery).toLocaleDateString()}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                    po.status === "received" ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]"
                    : po.status === "pending_approval" ? "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]"
                    : "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]"
                  }`}>{(po.status || "").replace(/_/g, " ")}</span>
                  {po.status !== "received" && po.status !== "pending_approval" && (
                    <button onClick={() => receive(po._id)} disabled={busyId === po._id}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--hos-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--hos-primary-hover)] disabled:opacity-60">
                      {busyId === po._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                      Receive
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}