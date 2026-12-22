"use client";

import { Fragment, useState } from "react";
import { Sidebar } from "@/components/sidebar";
import { formatDateShort } from "@/lib/format";
import type { Delivery, MaterialItem, Order } from "@/lib/material-types";
import { addDelivery, removeMaterial, saveOrder } from "./actions";

const fmt = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 2 });
const round = (n: number) => Math.round(n * 100) / 100;
const blank = (): MaterialItem => ({ id: crypto.randomUUID(), name: "", unit: "m²", qty: 0, unit2: "pcs", ratio: 0 });
const second = (i: MaterialItem) => Boolean(i.unit2 && i.ratio);

export function MaterialTracker({ user, orders, deliveries }: {
  user: { name: string; role: string };
  orders: Order[];
  deliveries: Delivery[];
}) {
  const [selected, setSelected] = useState("");
  const [modal, setModal] = useState<null | "new" | "edit" | "delivery">(null);
  const order = orders.find((o) => o.id === selected) ?? orders[0];
  const list = deliveries.filter((d) => d.orderId === order?.id);
  const isAdmin = user.role === "admin";

  async function remove(kind: "order" | "delivery", id: string, label: string) {
    if (!confirm(`Hapus ${label}?`)) return;
    const r = await removeMaterial(kind, id);
    if (!r.ok) alert(r.error);
  }

  return (
    <div className="app-shell">
      <Sidebar user={user} active="materials" />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <span className="topbar-title">Material Tracker</span>
            <span className="topbar-breadcrumb">{orders.length} PO</span>
          </div>
          <div className="topbar-right">
            <button className="btn btn-sm" onClick={() => setModal("new")}>PO baru</button>
            {order && <button className="btn btn-primary btn-sm" onClick={() => setModal("delivery")}>Catat surat jalan</button>}
          </div>
        </div>

        {!order ? (
          <p className="mat-head">Belum ada PO. Klik “PO baru” untuk mulai mencatat material.</p>
        ) : (
          <>
            <div className="mat-head">
              <select className="form-select" aria-label="Pilih PO" value={order.id} onChange={(e) => setSelected(e.target.value)}>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.poNumber} · {o.supplier} · {o.project}</option>)}
              </select>
              <div><b>{order.supplier}</b><br />{order.project}<br />{order.poNumber}, {formatDateShort(order.poDate)}</div>
              <button className="btn btn-sm" onClick={() => setModal("edit")}>Edit PO</button>
              {isAdmin && <button className="btn btn-sm btn-danger" onClick={() => remove("order", order.id, "PO ini beserta surat jalannya")}>Hapus PO</button>}
            </div>
            <div className="table-container">
              <table className="mat-table">
                <thead>
                  <tr>
                    <th>Item</th><th>Unit</th><th>Order</th><th>Terkirim</th><th>Sisa</th>
                    {list.map((d) => (
                      <th key={d.id}>
                        {formatDateShort(d.sjDate)}<br />{d.sjNumber}
                        {isAdmin && <button className="mat-x" aria-label={`Hapus surat jalan ${d.sjNumber}`} onClick={() => remove("delivery", d.id, `surat jalan ${d.sjNumber}`)}>×</button>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((i) => (
                    <Fragment key={i.id}>
                      {(second(i) ? (["qty", "qty2"] as const) : (["qty"] as const)).map((k) => {
                        const total = k === "qty" ? i.qty : round(i.qty * i.ratio);
                        const sent = round(list.reduce((s, d) => s + (d.lines[i.id]?.[k] ?? 0), 0));
                        const left = round(total - sent);
                        return (
                          <tr key={k} className={k === "qty2" ? "mat-sub" : ""}>
                            <td>{k === "qty" ? i.name : `${fmt(i.ratio)} ${i.unit2}/${i.unit}`}</td>
                            <td>{k === "qty" ? i.unit : i.unit2}</td>
                            <td>{fmt(total)}</td>
                            <td>{fmt(sent)}</td>
                            <td className={left < 0 ? "mat-over" : ""}>{left < 0 ? `Lebih ${fmt(-left)}` : fmt(left)}</td>
                            {list.map((d) => <td key={d.id}>{d.lines[i.id]?.[k] ? fmt(d.lines[i.id][k]) : ""}</td>)}
                          </tr>
                        );
                      })}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      {(modal === "new" || modal === "edit") && (
        <OrderForm order={modal === "edit" ? order : undefined} onSaved={setSelected} onClose={() => setModal(null)} />
      )}
      {modal === "delivery" && order && <DeliveryForm order={order} onClose={() => setModal(null)} />}
    </div>
  );
}

function Modal({ title, error, saving, onClose, onSave, children }: {
  title: string; error: string; saving: boolean; onClose: () => void; onSave: () => void; children: React.ReactNode;
}) {
  return (
    <div className="modal-overlay open">
      <div className="modal mat-modal" role="dialog" aria-label={title}>
        <div className="modal-header"><span className="modal-title">{title}</span></div>
        <div className="modal-body">{error && <div className="login-error show">{error}</div>}{children}</div>
        <div className="modal-footer">
          <button className="btn" onClick={onClose}>Batal</button>
          <button className="btn btn-primary" disabled={saving} onClick={onSave}>{saving ? "Menyimpan..." : "Simpan"}</button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = "text" }: { label: string; value: string | number; onChange: (v: string) => void; type?: string }) {
  return (
    <label className="form-group">
      <span className="form-label">{label}</span>
      <input className="form-input" type={type} step="any" min="0" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function OrderForm({ order, onSaved, onClose }: { order?: Order; onSaved: (id: string) => void; onClose: () => void }) {
  const [head, setHead] = useState({
    supplier: order?.supplier ?? "", project: order?.project ?? "", poNumber: order?.poNumber ?? "", poDate: order?.poDate ?? "",
  });
  const [items, setItems] = useState<MaterialItem[]>(order?.items ?? [blank()]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const patch = (id: string, p: Partial<MaterialItem>) => setItems((all) => all.map((i) => (i.id === id ? { ...i, ...p } : i)));

  async function save() {
    setSaving(true);
    const r = await saveOrder(order?.id ?? null, { ...head, items });
    setSaving(false);
    if (!r.ok) return setError(r.error);
    onSaved(r.data);
    onClose();
  }

  return (
    <Modal title={order ? "Edit PO" : "PO baru"} error={error} saving={saving} onClose={onClose} onSave={save}>
      <div className="form-grid-2">
        <Field label="Supplier" value={head.supplier} onChange={(supplier) => setHead({ ...head, supplier })} />
        <Field label="Nama project" value={head.project} onChange={(project) => setHead({ ...head, project })} />
        <Field label="Nomor PO" value={head.poNumber} onChange={(poNumber) => setHead({ ...head, poNumber })} />
        <Field label="Tanggal PO" type="date" value={head.poDate} onChange={(poDate) => setHead({ ...head, poDate })} />
      </div>
      {items.map((i) => (
        <div key={i.id} className="mat-item">
          <Field label="Item" value={i.name} onChange={(name) => patch(i.id, { name })} />
          <Field label="Jumlah order" type="number" value={i.qty || ""} onChange={(v) => patch(i.id, { qty: Number(v) })} />
          <Field label="Unit" value={i.unit} onChange={(unit) => patch(i.id, { unit })} />
          <Field label="Unit ke-2" value={i.unit2} onChange={(unit2) => patch(i.id, { unit2 })} />
          <Field label={`Isi per 1 ${i.unit}`} type="number" value={i.ratio || ""} onChange={(v) => patch(i.id, { ratio: Number(v) })} />
          <button className="btn btn-sm" disabled={items.length === 1} onClick={() => setItems(items.filter((x) => x.id !== i.id))}>Hapus</button>
        </div>
      ))}
      <button className="btn btn-sm" onClick={() => setItems([...items, blank()])}>Tambah item</button>
      <small>Jika hanya 1 unit, kosongkan “Isi per 1 unit”.</small>
    </Modal>
  );
}

function DeliveryForm({ order, onClose }: { order: Order; onClose: () => void }) {
  const [sjNumber, setNumber] = useState("");
  const [sjDate, setDate] = useState("");
  const [vol, setVol] = useState<Record<string, { qty: number; qty2: number }>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Mengisi satu unit otomatis menghitung unit pasangannya (masih bisa dikoreksi).
  function change(i: MaterialItem, k: "qty" | "qty2", n: number) {
    const cur = vol[i.id] ?? { qty: 0, qty2: 0 };
    const next = { ...cur, [k]: n };
    if (second(i)) {
      if (k === "qty") next.qty2 = round(n * i.ratio);
      else next.qty = round(n / i.ratio);
    }
    setVol({ ...vol, [i.id]: next });
  }

  async function save() {
    const lines = Object.fromEntries(Object.entries(vol).filter(([, v]) => v.qty || v.qty2));
    if (!Object.keys(lines).length) return setError("Isi volume minimal 1 item.");
    setSaving(true);
    const r = await addDelivery({ orderId: order.id, sjNumber, sjDate, lines });
    setSaving(false);
    if (!r.ok) return setError(r.error);
    onClose();
  }

  return (
    <Modal title={`Surat jalan untuk ${order.poNumber}`} error={error} saving={saving} onClose={onClose} onSave={save}>
      <div className="form-grid-2">
        <Field label="Nomor surat jalan" value={sjNumber} onChange={setNumber} />
        <Field label="Tanggal surat jalan" type="date" value={sjDate} onChange={setDate} />
      </div>
      {order.items.map((i) => (
        <div key={i.id} className="form-grid-2">
          <Field label={`${i.name} (${i.unit})`} type="number" value={vol[i.id]?.qty || ""} onChange={(v) => change(i, "qty", Number(v))} />
          {second(i) && <Field label={`${i.name} (${i.unit2})`} type="number" value={vol[i.id]?.qty2 || ""} onChange={(v) => change(i, "qty2", Number(v))} />}
        </div>
      ))}
    </Modal>
  );
}
