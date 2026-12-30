"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { summarize } from "@/lib/material-calc";
import { Sidebar } from "@/components/sidebar";
import { formatDateShort } from "@/lib/format";
import type { Delivery, MaterialItem, Order } from "@/lib/material-types";
import { exportRecapExcel, exportRecapPDF } from "@/components/export-recap";
import { uploadPhoto } from "./photo-modal";
import { addDelivery, removeMaterial, saveOrder, updateDelivery } from "./actions";

const fmt = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const round = (n: number) => Math.round(n * 100) / 100;
const blank = (): MaterialItem => ({ id: crypto.randomUUID(), name: "", unit: "m²", qty: 0, unit2: "pcs", ratio: 0 });
const second = (i: MaterialItem) => Boolean(i.unit2 && i.ratio);

export function OrderDetail({ user, order, list, photos }: {
  photos: Record<string, number>;
  user: { name: string; role: string };
  order: Order;
  list: Delivery[];
}) {
  const router = useRouter();
  const [modal, setModal] = useState<null | "edit" | "delivery">(null);
  const isAdmin = user.role === "admin";
  const [viewing, setViewing] = useState<Delivery | null>(null);
  // Nama & unit setiap produk (termasuk turunan) untuk kartu surat jalan di mobile.
  const products = order.items.flatMap((i) => [i, ...(i.variants ?? []).map((v) => ({ ...i, ...v }))]);

  async function remove(kind: "order" | "delivery", id: string, label: string) {
    if (!confirm(`Hapus ${label}?`)) return false;
    const r = await removeMaterial(kind, id);
    if (!r.ok) { alert(r.error); return false; }
    if (kind === "order") router.push("/materials");
    return true;
  }
  const removeSj = (d: Delivery) => remove("delivery", d.id, `surat jalan ${d.sjNumber}`);

  return (
    <div className="app-shell">
      <Sidebar user={user} active="materials" />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <span className="topbar-title">{order.poNumber}</span>
            <Link className="topbar-breadcrumb" href="/materials">← Daftar PO</Link>
          </div>
          <div className="topbar-right">
            <button className="btn btn-sm" onClick={() => exportRecapExcel(order, list).catch(() => alert("Export Excel gagal."))}>Excel</button>
            <button className="btn btn-sm" onClick={() => exportRecapPDF(order, list).catch(() => alert("Export PDF gagal."))}>PDF</button>
            <button className="btn btn-sm" onClick={() => setModal("edit")}>Edit PO</button>
            {isAdmin && <button className="btn btn-sm btn-danger" onClick={() => remove("order", order.id, "PO ini beserta surat jalannya")}>Hapus PO</button>}
            <button className="btn btn-primary btn-sm" onClick={() => setModal("delivery")}>Catat surat jalan</button>
          </div>
        </div>
        <div className="po-body">
          <dl className="po-info">
            <div><dt>Supplier</dt><dd>{order.supplier}</dd></div>
            <div><dt>Nama Project</dt><dd>{order.project}</dd></div>
            <div><dt>Tanggal PO</dt><dd>{formatDateShort(order.poDate)}</dd></div>
            <div><dt>Surat Jalan</dt><dd>{list.length}</dd></div>
          </dl>

          <h2 className="po-title">Ringkasan item</h2>
          <div className="po-cards">
            {order.items.map((i) => {
              const x = summarize(i, list);
              const state = x.left < 0 ? "over" : i.qty > 0 && x.left === 0 ? "done" : "";
              const pcs = (n: number) => second(i) && <small>{fmt(round(n * i.ratio))} {i.unit2}</small>;
              return (
                <section key={i.id} className={`po-card ${state}`}>
                  <header><b>{i.name}</b><span>{state === "over" ? "Lebih kirim" : state === "done" ? "Selesai" : `${x.percent}%`}</span></header>
                  <div className={`bar ${state}`}><i style={{ width: `${x.percent}%` }} /></div>
                  <div className="po-stats">
                    <div>Order<strong>{fmt(i.qty)} {i.unit}</strong>{pcs(i.qty)}</div>
                    <div>Terkirim<strong>{fmt(x.sent)} {i.unit}</strong>{pcs(x.sent)}</div>
                    <div>{x.left < 0 ? "Lebih" : "Sisa"}<strong>{fmt(Math.abs(x.left))} {i.unit}</strong>{pcs(Math.abs(x.left))}</div>
                  </div>
                  {x.parts.length > 1 && x.parts.map((p) => (
                    <p key={p.id}>↳ {p.name}: {fmt(p.qty)} {i.unit}{second(i) && ` · ${fmt(p.qty2)} ${i.unit2}`}</p>
                  ))}
                </section>
              );
            })}
          </div>

          <h2 className="po-title">Log surat jalan</h2>
          {!list.length ? <p>Belum ada surat jalan. Klik “Catat surat jalan” saat kiriman datang.</p> : (
            <>
              <div className="po-recap">
                <RecapTable order={order} list={list} photos={photos} onOpen={setViewing} />
              </div>
              <div className="po-sj">
                {[...list].reverse().map((d) => (
                  <section key={d.id} className="po-card sj-open" {...openable(() => setViewing(d), d.sjNumber)}>
                    <header>
                      <b>{d.sjNumber}{photos[d.id] && <PhotoIcon />}</b><span>{formatDateShort(d.sjDate)}</span>
                    </header>
                    {products.filter((p) => d.lines[p.id]).map((p) => (
                      <p key={p.id}>{p.name}<strong>{fmt(d.lines[p.id].qty)} {p.unit}</strong>{second(p) && <small>{fmt(d.lines[p.id].qty2)} {p.unit2}</small>}</p>
                    ))}
                    
                  </section>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      {modal === "edit" && <OrderForm order={order} onSaved={() => router.refresh()} onClose={() => setModal(null)} />}
      {viewing && (
        <DeliveryForm
          order={order}
          delivery={viewing}
          version={photos[viewing.id]}
          onDelete={isAdmin ? () => { removeSj(viewing).then((ok) => ok && setViewing(null)); } : undefined}
          onClose={() => setViewing(null)}
        />
      )}
      {modal === "delivery" && <DeliveryForm order={order} onClose={() => setModal(null)} />}
    </div>
  );
}

const PhotoIcon = () => (
  <svg className="sj-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" role="img" aria-label="Ada foto">
    <path d="M2 5h3l1-2h4l1 2h3v8H2z" />
    <circle cx="8" cy="9" r="2.25" />
  </svg>
);

const openable = (open: () => void, sj: string) => ({
  role: "button",
  tabIndex: 0,
  title: `Edit, foto, atau hapus surat jalan ${sj}`,
  onClick: open,
  onKeyDown: (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
  },
});

function RecapTable({ order, list, photos, onOpen }: {
  photos: Record<string, number>; onOpen: (d: Delivery) => void;
  order: Order; list: Delivery[];
}) {
  // Jumlah satu surat jalan (atau semuanya) untuk beberapa produk sekaligus.
  const sum = (ds: Delivery[], ids: string[], k: "qty" | "qty2") =>
    round(ds.reduce((t, d) => t + ids.reduce((s, id) => s + (d.lines[id]?.[k] ?? 0), 0), 0));
  const show = (n: number) => (n ? fmt(n) : "");

  return (
    <table className="mat-table" style={{ width: 530 + list.length * 110 }}>
      <colgroup>
        {[190, 60, 95, 95, 90, ...list.map(() => 110)].map((w, n) => <col key={n} style={{ width: w }} />)}
      </colgroup>
      <thead>
        <tr>
          <th>Item</th><th>Unit</th><th>Order</th><th>Terkirim</th><th>Sisa</th>
          {list.map((d) => (
            <th key={d.id} className="sj-open" {...openable(() => onOpen(d), d.sjNumber)}>
              {formatDateShort(d.sjDate)}<br />{d.sjNumber}{photos[d.id] && <PhotoIcon />}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {order.items.map((i) => {
          const variants = i.variants ?? [];
          const ids = [i.id, ...variants.map((v) => v.id)];
          const units = second(i) ? (["qty", "qty2"] as const) : (["qty"] as const);
          // Jika ada turunan, baris unit ke-2 dihitung setara item PO (unit utama × isi item PO).
          const value = (ds: Delivery[], k: "qty" | "qty2") =>
            k === "qty2" && variants.length ? round(sum(ds, ids, "qty") * i.ratio) : sum(ds, ids, k);
          return (
            <Fragment key={i.id}>
              {units.map((k) => {
                const total = k === "qty" ? i.qty : round(i.qty * i.ratio);
                const sent = value(list, k);
                const left = Math.round(total - sent);
                return (
                  <tr key={k} className={`${k === "qty2" ? "mat-sub" : ""} ${total > 0 && left === 0 ? "mat-done" : ""}`}>
                    <td>{k === "qty" ? i.name : `${fmt(i.ratio)} ${i.unit2}/${i.unit}`}</td>
                    <td>{k === "qty" ? i.unit : i.unit2}</td>
                    <td>{fmt(total)}</td>
                    <td>{fmt(sent)}</td>
                    <td className={left < 0 ? "mat-over" : ""}>{left < 0 ? `Lebih ${fmt(-left)}` : fmt(left)}</td>
                    {list.map((d) => <td key={d.id}>{show(value([d], k))}</td>)}
                  </tr>
                );
              })}
              {variants.length > 0 && [{ id: i.id, name: i.name, ratio: i.ratio }, ...variants].flatMap((v) =>
                units.map((k) => (
                  <tr key={v.id + k} className={`mat-part ${k === "qty2" ? "mat-sub" : ""}`}>
                    <td>{k === "qty" ? `↳ ${v.name}` : `${fmt(v.ratio)} ${i.unit2}/${i.unit}`}</td>
                    <td>{k === "qty" ? i.unit : i.unit2}</td>
                    <td></td>
                    <td>{fmt(sum(list, [v.id], k))}</td>
                    <td></td>
                    {list.map((d) => <td key={d.id}>{show(sum([d], [v.id], k))}</td>)}
                  </tr>
                )),
              )}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}

export function Modal({ title, error, saving, onClose, onSave, onDelete, children }: {
  onDelete?: () => void;
  title: string; error: string; saving: boolean; onClose: () => void; onSave: () => void; children: React.ReactNode;
}) {
  return (
    <div className="modal-overlay open">
      <div className="modal mat-modal" role="dialog" aria-label={title}>
        <div className="modal-header"><span className="modal-title">{title}</span></div>
        <div className="modal-body">{error && <div className="login-error show">{error}</div>}{children}</div>
        <div className="modal-footer">
          {onDelete && <button className="btn btn-danger" style={{ marginRight: "auto" }} onClick={onDelete}>Hapus</button>}
          <button className="btn" onClick={onClose}>Batal</button>
          <button className="btn btn-primary" disabled={saving} onClick={onSave}>{saving ? "Menyimpan..." : "Simpan"}</button>
        </div>
      </div>
    </div>
  );
}

export function Field({ label, value, onChange, type = "text", list }: { label: string; value: string | number; onChange: (v: string) => void; type?: string; list?: string }) {
  return (
    <label className="form-group">
      <span className="form-label">{label}</span>
      <input className="form-input" type={type} list={list} step={type === "number" ? "any" : undefined} min={type === "number" ? "0" : undefined} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function OrderForm({ order, onSaved, onClose }: { order?: Order; onSaved: (id: string) => void; onClose: () => void }) {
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
        <Fragment key={i.id}>
        <div className="mat-item">
          <Field label="Item" value={i.name} onChange={(name) => patch(i.id, { name })} />
          <Field label="Jumlah order" type="number" value={i.qty || ""} onChange={(v) => patch(i.id, { qty: Number(v) })} />
          <Field label="Unit" value={i.unit} onChange={(unit) => patch(i.id, { unit })} />
          <Field label="Unit ke-2" value={i.unit2} onChange={(unit2) => patch(i.id, { unit2 })} />
          <Field label={`Isi per 1 ${i.unit}`} type="number" value={i.ratio || ""} onChange={(v) => patch(i.id, { ratio: Number(v) })} />
          <button className="btn btn-sm" disabled={items.length === 1} onClick={() => setItems(items.filter((x) => x.id !== i.id))}>Hapus</button>
        </div>
        {(i.variants ?? []).map((v) => {
          const edit = (p: Partial<typeof v>) => patch(i.id, { variants: i.variants!.map((x) => (x.id === v.id ? { ...x, ...p } : x)) });
          return (
            <div key={v.id} className="mat-item mat-variant">
              <Field label="↳ Produk turunan" value={v.name} onChange={(name) => edit({ name })} />
              <Field label={`Isi per 1 ${i.unit}`} type="number" value={v.ratio || ""} onChange={(n) => edit({ ratio: Number(n) })} />
              <button className="btn btn-sm" onClick={() => confirm("Hapus produk turunan? Volumenya di surat jalan tidak akan dihitung lagi.") && patch(i.id, { variants: i.variants!.filter((x) => x.id !== v.id) })}>Hapus</button>
            </div>
          );
        })}
        <button className="btn btn-sm" onClick={() => patch(i.id, { variants: [...(i.variants ?? []), { id: crypto.randomUUID(), name: "", ratio: 0 }] })}>Tambah produk turunan</button>
        </Fragment>
      ))}
      <button className="btn btn-sm" onClick={() => setItems([...items, blank()])}>Tambah item</button>
      <small>Jika hanya 1 unit, kosongkan “Isi per 1 unit”.</small>
    </Modal>
  );
}

function DeliveryForm({ order, delivery, version, onDelete, onClose }: {
  order: Order; delivery?: Delivery; version?: number; onDelete?: () => void; onClose: () => void;
}) {
  const [sjNumber, setNumber] = useState(delivery?.sjNumber ?? "");
  const [sjDate, setDate] = useState(delivery?.sjDate ?? "");
  const [photo, setPhoto] = useState<File>();
  const [vol, setVol] = useState<Record<string, { qty: number; qty2: number }>>(delivery?.lines ?? {});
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
    const input = { orderId: order.id, sjNumber, sjDate, lines };
    const r = delivery ? await updateDelivery(delivery.id, input) : await addDelivery(input);
    if (!r.ok) {
      setSaving(false);
      return setError(r.error);
    }
    // Surat jalan sudah tersimpan; foto yang gagal bisa ditambahkan menyusul.
    if (photo) {
      const sent = await uploadPhoto(r.data, photo).catch(() => null);
      if (!sent?.ok) alert("Surat jalan tersimpan, tetapi foto gagal diunggah. Tambahkan lagi lewat kolom surat jalannya.");
    }
    onClose();
  }

  return (
    <Modal title={delivery ? `Surat jalan ${delivery.sjNumber}` : `Surat jalan untuk ${order.poNumber}`} onDelete={onDelete} error={error} saving={saving} onClose={onClose} onSave={save}>
      <div className="form-grid-2">
        <Field label="Nomor surat jalan" value={sjNumber} onChange={setNumber} />
        <Field label="Tanggal surat jalan" type="date" value={sjDate} onChange={setDate} />
      </div>
      {delivery && version && (
        <a href={`/materials/photo/${delivery.id}?v=${version}`} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="sj-photo" src={`/materials/photo/${delivery.id}?v=${version}`} alt={`Foto surat jalan ${delivery.sjNumber}`} />
        </a>
      )}
      <label className="form-group">
        <span className="form-label">{version ? "Ganti foto" : "Foto surat jalan (opsional)"}</span>
        <input className="form-input" type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0])} />
      </label>
      {order.items.flatMap((item) => [item, ...(item.variants ?? []).map((v) => ({ ...item, ...v }))]).map((i) => (
        <div key={i.id} className="form-grid-2">
          <Field label={`${i.name} (${i.unit})`} type="number" value={vol[i.id]?.qty || ""} onChange={(v) => change(i, "qty", Number(v))} />
          {second(i) && <Field label={`${i.name} (${i.unit2})`} type="number" value={vol[i.id]?.qty2 || ""} onChange={(v) => change(i, "qty2", Number(v))} />}
        </div>
      ))}
    </Modal>
  );
}
