"use client";

import { useState } from "react";
import { updateHistory } from "@/app/actions";
import { STATUSES, STATUS_LABEL } from "@/lib/constants";
import type { HistoryRow, Person } from "@/lib/types";

const toLocal = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export function HistoryModal({ documentId, row, people, onSaved, onClose }: {
  documentId: string;
  row: HistoryRow;
  people: Person[];
  onSaved: () => void;
  onClose: () => void;
}) {
  const [status, setStatus] = useState(row.status);
  const [holderId, setHolder] = useState(row.holderId ?? "");
  const [at, setAt] = useState(toLocal(row.changedAt));
  const [notes, setNotes] = useState(row.notes ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!at) return setError("Tanggal/waktu wajib diisi.");
    setSaving(true);
    const r = await updateHistory(row.id, { documentId, status, holderId, notes, changedAt: new Date(at).toISOString() });
    setSaving(false);
    if (!r.ok) return setError(r.error);
    onSaved();
  }

  return (
    <div className="modal-overlay open">
      <div className="modal" role="dialog" aria-label="Edit sirkulasi dokumen">
        <div className="modal-header"><span className="modal-title">Edit sirkulasi dokumen</span></div>
        <div className="modal-body">
          {error && <div className="login-error show">{error}</div>}
          <label className="form-group">
            <span className="form-label">Status</span>
            <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
            </select>
          </label>
          <label className="form-group">
            <span className="form-label">Pemegang</span>
            <select className="form-select" value={holderId} onChange={(e) => setHolder(e.target.value)}>
              <option value="">— Tidak ada —</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.name}{p.position ? ` · ${p.position}` : ""}</option>)}
            </select>
          </label>
          <label className="form-group">
            <span className="form-label">Tanggal & waktu</span>
            <input className="form-input" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
          </label>
          <label className="form-group">
            <span className="form-label">Catatan</span>
            <textarea className="form-textarea" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
        </div>
        <div className="modal-footer">
          <button className="btn" onClick={onClose}>Batal</button>
          <button className="btn btn-primary" disabled={saving} onClick={save}>{saving ? "Menyimpan..." : "Simpan"}</button>
        </div>
      </div>
    </div>
  );
}
