"use client";

import { useState } from "react";
import {
  addStatusHistory,
  createDocType,
  createDocument,
  createPerson,
  deleteDocType,
  deletePerson,
  updateDocument,
} from "@/app/actions";
import { STATUSES, STATUS_LABEL } from "@/lib/constants";
import { localDateInput, localTimeInput } from "@/lib/format";
import type { DocRow, DocType, Person, Result } from "@/lib/types";
import { Icon, ICON, Modal } from "./ui";

type Notify = (msg: string, type?: "success" | "error" | "info") => void;

const personLabel = (p: Person) =>
  p.position ? `${p.name} · ${p.position}` : p.name;

/** Jalankan server action, tampilkan toast; return true bila sukses. */
async function exec(
  fn: () => Promise<Result<unknown>>,
  notify: Notify,
  okMsg: string,
) {
  const r = await fn();
  if (r.ok) notify(okMsg, "success");
  else notify(r.error, "error");
  return r.ok;
}

/* ───────── Dokumen: tambah / edit ───────── */

export function DocModal({
  doc,
  types,
  people,
  onClose,
  onSaved,
  notify,
}: {
  doc: DocRow | null;
  types: DocType[];
  people: Person[];
  onClose: () => void;
  onSaved: () => void;
  notify: Notify;
}) {
  const [f, setF] = useState({
    docNumber: doc?.docNumber ?? "",
    documentTypeId: doc?.documentTypeId ?? "",
    title: doc?.title ?? "",
    area: doc?.area ?? "",
    currentStatus: doc?.currentStatus ?? "submit",
    submitDate: doc?.submitDate ?? (doc ? "" : localDateInput()),
    submittedBy: doc?.submittedBy ?? "",
    currentHolderId: doc?.currentHolderId ?? "",
  });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => setF((p) => ({ ...p, [k]: e.target.value }));

  async function save() {
    if (!f.title.trim() || !f.documentTypeId) {
      notify("Judul dan jenis dokumen wajib diisi.", "error");
      return;
    }
    setBusy(true);
    const ok = await exec(
      () => (doc ? updateDocument(doc.id, f) : createDocument(f)),
      notify,
      doc ? "Dokumen berhasil diperbarui." : "Dokumen berhasil ditambahkan.",
    );
    setBusy(false);
    if (ok) onSaved();
  }

  return (
    <Modal
      title={doc ? "Edit dokumen" : "Dokumen baru"}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-sm" onClick={onClose}>
            Batal
          </button>
          <button className="btn btn-primary btn-sm" onClick={save} disabled={busy}>
            {busy ? "Menyimpan..." : "Simpan"}
          </button>
        </>
      }
    >
      <div className="form-grid-2">
        <div className="form-group">
          <label className="form-label">Nomor dokumen</label>
          <input className="form-input" value={f.docNumber} onChange={set("docNumber")} placeholder="SPK-2024-001" />
        </div>
        <div className="form-group">
          <label className="form-label">
            Jenis dokumen <span className="req">*</span>
          </label>
          <select className="form-select" value={f.documentTypeId} onChange={set("documentTypeId")}>
            <option value="">Pilih jenis...</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="form-group">
        <label className="form-label">
          Judul dokumen <span className="req">*</span>
        </label>
        <input className="form-input" value={f.title} onChange={set("title")} placeholder="Contoh: Pekerjaan struktur gedung A" />
      </div>
      <div className="form-grid-2">
        <div className="form-group">
          <label className="form-label">Area / lokasi</label>
          <input className="form-input" value={f.area} onChange={set("area")} placeholder="Contoh: Area 1, Zona B" />
        </div>
        <div className="form-group">
          <label className="form-label">
            {doc ? "Status" : "Status awal"} <span className="req">*</span>
          </label>
          <select className="form-select" value={f.currentStatus} onChange={set("currentStatus")}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="form-grid-2">
        <div className="form-group">
          <label className="form-label">Tanggal submit</label>
          <input className="form-input" type="date" value={f.submitDate} onChange={set("submitDate")} />
        </div>
        <div className="form-group">
          <label className="form-label">Dibuat oleh (orang)</label>
          <select className="form-select" value={f.submittedBy} onChange={set("submittedBy")}>
            <option value="">— Pilih orang —</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {personLabel(p)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="form-group">
        <label className="form-label">Pemegang saat ini</label>
        <select className="form-select" value={f.currentHolderId} onChange={set("currentHolderId")}>
          <option value="">— Belum ada —</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {personLabel(p)}
            </option>
          ))}
        </select>
      </div>
    </Modal>
  );
}

/* ───────── Update status ───────── */

export function StatusModal({
  doc,
  people,
  onClose,
  onSaved,
  notify,
}: {
  doc: DocRow;
  people: Person[];
  onClose: () => void;
  onSaved: () => void;
  notify: Notify;
}) {
  const [status, setStatus] = useState("");
  const [holderId, setHolderId] = useState("");
  const [date, setDate] = useState(localDateInput());
  const [time, setTime] = useState(localTimeInput());
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!status) return notify("Pilih status baru.", "error");
    if (!date || !time) return notify("Tanggal dan waktu wajib diisi.", "error");
    setBusy(true);
    const ok = await exec(
      () =>
        addStatusHistory({
          documentId: doc.id,
          status,
          holderId,
          notes,
          // dibaca sebagai waktu lokal browser, lalu dikirim sebagai UTC
          changedAt: new Date(`${date}T${time}:00`).toISOString(),
        }),
      notify,
      "Status berhasil diperbarui.",
    );
    setBusy(false);
    if (ok) onSaved();
  }

  return (
    <Modal
      title="Update status dokumen"
      maxWidth={440}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-sm" onClick={onClose}>
            Batal
          </button>
          <button className="btn btn-primary btn-sm" onClick={save} disabled={busy}>
            {busy ? "Menyimpan..." : "Update status"}
          </button>
        </>
      }
    >
      <div className="form-group">
        <label className="form-label">
          Status baru <span className="req">*</span>
        </label>
        <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Pilih status...</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </div>
      <div className="form-group">
        <label className="form-label">Pemegang baru</label>
        <select className="form-select" value={holderId} onChange={(e) => setHolderId(e.target.value)}>
          <option value="">— Sama seperti sebelumnya —</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {personLabel(p)}
            </option>
          ))}
        </select>
      </div>
      <div className="form-grid-2">
        <div className="form-group">
          <label className="form-label">
            Tanggal <span className="req">*</span>
          </label>
          <input className="form-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label">
            Waktu <span className="req">*</span>
          </label>
          <input className="form-input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
      </div>
      <div className="form-group">
        <label className="form-label">Catatan</label>
        <textarea
          className="form-textarea"
          style={{ minHeight: 60 }}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Keterangan perubahan status (opsional)..."
        />
      </div>
    </Modal>
  );
}

/* ───────── Kelola kontak ───────── */

export function PeopleModal({
  people,
  isAdmin,
  onClose,
  onChanged,
  notify,
}: {
  people: Person[];
  isAdmin: boolean;
  onClose: () => void;
  onChanged: () => void;
  notify: Notify;
}) {
  const empty = { name: "", position: "", division: "", phone: "" };
  const [f, setF] = useState(empty);
  const [busy, setBusy] = useState(false);

  async function add() {
    if (!f.name.trim()) return notify("Nama kontak wajib diisi.", "error");
    setBusy(true);
    const ok = await exec(() => createPerson(f), notify, "Kontak ditambahkan.");
    setBusy(false);
    if (ok) {
      setF(empty);
      onChanged();
    }
  }

  async function remove(p: Person) {
    if (!confirm(`Hapus kontak "${p.name}"?`)) return;
    if (await exec(() => deletePerson(p.id), notify, "Kontak dihapus."))
      onChanged();
  }

  const inp = (k: keyof typeof f, ph: string, flex = 2) => (
    <input
      className="form-input"
      placeholder={ph}
      value={f[k]}
      onChange={(e) => setF((p) => ({ ...p, [k]: e.target.value }))}
      style={{ flex, minWidth: 100 }}
    />
  );

  return (
    <Modal
      title="Kelola kontak"
      maxWidth={600}
      onClose={onClose}
      footer={
        <button className="btn btn-sm" onClick={onClose}>
          Tutup
        </button>
      }
    >
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {inp("name", "Nama *")}
        {inp("position", "Jabatan")}
        {inp("division", "Divisi")}
        {inp("phone", "No. HP")}
        <button className="btn btn-primary btn-sm" onClick={add} disabled={busy} style={{ flexShrink: 0 }}>
          Tambah
        </button>
      </div>
      <div className="list-box">
        {people.length === 0 ? (
          <div className="empty-state" style={{ padding: 24 }}>Belum ada kontak.</div>
        ) : (
          <table className="mini-table">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Jabatan</th>
                <th>Divisi</th>
                <th>No. HP</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.id}>
                  <td className="strong">{p.name}</td>
                  <td>{p.position || "—"}</td>
                  <td>{p.division || "—"}</td>
                  <td>{p.phone || "—"}</td>
                  <td style={{ padding: "8px 4px" }}>
                    {isAdmin && (
                      <button className="btn-icon" onClick={() => remove(p)} aria-label="Hapus">
                        <Icon d={ICON.trash} size={13} style={{ color: "var(--danger)" }} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Modal>
  );
}

/* ───────── Jenis dokumen ───────── */

export function DocTypeModal({
  types,
  isAdmin,
  onClose,
  onChanged,
  notify,
}: {
  types: DocType[];
  isAdmin: boolean;
  onClose: () => void;
  onChanged: () => void;
  notify: Notify;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    if (!name.trim()) return notify("Nama jenis dokumen wajib diisi.", "error");
    setBusy(true);
    const ok = await exec(
      () => createDocType({ name, description }),
      notify,
      "Jenis dokumen ditambahkan.",
    );
    setBusy(false);
    if (ok) {
      setName("");
      setDescription("");
      onChanged();
    }
  }

  async function remove(t: DocType) {
    if (!confirm(`Hapus jenis dokumen "${t.name}"? Pastikan tidak ada dokumen dengan jenis ini.`))
      return;
    if (await exec(() => deleteDocType(t.id), notify, "Jenis dokumen dihapus."))
      onChanged();
  }

  return (
    <Modal
      title="Jenis dokumen"
      maxWidth={460}
      onClose={onClose}
      footer={
        <button className="btn btn-sm" onClick={onClose}>
          Tutup
        </button>
      }
    >
      <div style={{ display: "flex", gap: 8 }}>
        <input className="form-input" placeholder="Nama jenis *" value={name} onChange={(e) => setName(e.target.value)} style={{ flex: 2 }} />
        <input className="form-input" placeholder="Keterangan" value={description} onChange={(e) => setDescription(e.target.value)} style={{ flex: 3 }} />
        <button className="btn btn-primary btn-sm" onClick={add} disabled={busy} style={{ flexShrink: 0 }}>
          Tambah
        </button>
      </div>
      <div className="list-box">
        {types.length === 0 ? (
          <div className="empty-state" style={{ padding: 24 }}>Belum ada jenis dokumen.</div>
        ) : (
          <table className="mini-table">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Keterangan</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {types.map((t) => (
                <tr key={t.id}>
                  <td className="strong">{t.name}</td>
                  <td>{t.description || "—"}</td>
                  <td style={{ padding: "8px 4px" }}>
                    {isAdmin && (
                      <button className="btn-icon" onClick={() => remove(t)} aria-label="Hapus">
                        <Icon d={ICON.trash} size={13} style={{ color: "var(--danger)" }} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Modal>
  );
}
