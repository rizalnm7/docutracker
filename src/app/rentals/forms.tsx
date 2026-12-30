"use client";

import { useState } from "react";
import { compressImage } from "@/lib/compress-image";
import { formatDateShort, localDateInput } from "@/lib/format";
import { num, overlaps, workHours, type RentalEntry, type RentalProject } from "@/lib/rental-calc";
import { Field, Modal } from "../materials/material-tracker";
import { addEntries, saveProject, saveRentalPhoto, updateEntry } from "./actions";

export function ProjectForm({ project, onSaved, onClose }: { project?: RentalProject; onSaved: (id: string) => void; onClose: () => void }) {
  const [v, setV] = useState({
    spkNumber: project?.spkNumber ?? "", name: project?.name ?? "", work: project?.work ?? "",
    location: project?.location ?? "", supervisor: project?.supervisor ?? "HARIONO",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const r = await saveProject(project?.id ?? null, v);
    setSaving(false);
    if (!r.ok) return setError(r.error);
    onSaved(r.data);
    onClose();
  }

  return (
    <Modal title={project ? "Edit project" : "Project baru"} error={error} saving={saving} onClose={onClose} onSave={save}>
      <div className="form-grid-2">
        <Field label="Nomor SPK" value={v.spkNumber} onChange={(spkNumber) => setV({ ...v, spkNumber })} />
        <Field label="Nama project" value={v.name} onChange={(name) => setV({ ...v, name })} />
      </div>
      <Field label="Pekerjaan" value={v.work} onChange={(work) => setV({ ...v, work })} />
      <div className="form-grid-2">
        <Field label="Lokasi" value={v.location} onChange={(location) => setV({ ...v, location })} />
        <Field label="Supervisor (Mengetahui)" value={v.supervisor} onChange={(supervisor) => setV({ ...v, supervisor })} />
      </div>
    </Modal>
  );
}

const unique = (list: string[]) => [...new Set(list.filter(Boolean))].sort();

export function EntryForm({ projectId, list, entry, version, isAdmin, onDelete, onClose }: {
  projectId: string; list: RentalEntry[]; entry?: RentalEntry; version?: number;
  isAdmin: boolean; onDelete?: () => void; onClose: () => void;
}) {
  // Isian baru meniru catatan terakhir agar petugas cukup mengganti tanggal/plat.
  const last = entry ?? list[list.length - 1];
  const [v, setV] = useState({
    workDate: entry?.workDate ?? localDateInput(),
    equipment: last?.equipment ?? "",
    contractor: last?.contractor ?? "",
    startTime: entry?.startTime ?? "08:00",
    endTime: entry?.endTime ?? "17:00",
    breakStart: entry ? entry.breakStart : "12:00",
    breakEnd: entry ? entry.breakEnd : "13:00",
    note: entry?.note ?? "",
  });
  // null = otomatis: sampai 5 jam dihitung ½ hari.
  const [half, setHalf] = useState<boolean | null>(entry ? entry.halfDay : null);
  const [plates, setPlates] = useState<string[]>(entry?.plate ? [entry.plate] : []);
  const [typed, setTyped] = useState("");
  const [photo, setPhoto] = useState<File>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (p: Partial<typeof v>) => setV({ ...v, ...p });

  const hours = workHours(v);
  const halfDay = half ?? (hours > 0 && hours <= 5);
  const sameType = list.filter((e) => e.equipment === v.equipment.trim().toUpperCase());
  const known = unique([...sameType.map((e) => e.plate), ...plates]);
  const toggle = (p: string) =>
    setPlates(entry ? (plates.includes(p) ? [] : [p]) : plates.includes(p) ? plates.filter((x) => x !== p) : [...plates, p]);
  // Plat yang baru diketik ikut disimpan walau tombol Tambah belum ditekan.
  const chosen = () => {
    const extra = typed.trim().toUpperCase();
    if (!extra) return plates;
    return entry ? [extra] : unique([...plates, extra]);
  };
  const addTyped = () => { setPlates(chosen()); setTyped(""); };
  const count = entry ? 1 : Math.max(1, chosen().length);
  const readOnly = Boolean(entry) && !isAdmin;

  async function sendPhoto(entryId: string) {
    const form = new FormData();
    form.set("entryId", entryId);
    form.set("photo", await compressImage(photo!), "sj.jpg");
    return saveRentalPhoto(form);
  }

  async function save() {
    setError("");
    // Petugas yang membuka catatan lama hanya bisa menambah foto.
    if (readOnly) {
      if (!photo) return onClose();
      setSaving(true);
      const sent = await sendPhoto(entry!.id).catch(() => null);
      setSaving(false);
      return sent?.ok ? onClose() : setError(sent?.error ?? "Foto gagal diunggah.");
    }

    const units = chosen();
    const clash = (units.length ? units : [""]).filter((plate) =>
      list.some((e) => e.id !== entry?.id && overlaps({ ...v, plate }, e)));
    if (clash.length && !confirm(`${clash.join(", ") || v.equipment} sudah tercatat pada ${formatDateShort(v.workDate)} di jam yang sama. Tetap simpan?`)) return;

    setSaving(true);
    const data = { ...v, projectId, halfDay };
    const r = entry
      ? await updateEntry(entry.id, { ...data, plate: units[0] ?? "" })
      : await addEntries({ ...data, plates: units });
    if (!r.ok) {
      setSaving(false);
      return setError(r.error);
    }
    // Data sudah tersimpan; foto yang gagal bisa ditambahkan menyusul.
    if (photo && count === 1) {
      const sent = await sendPhoto(Array.isArray(r.data) ? r.data[0] : r.data).catch(() => null);
      if (!sent?.ok) alert("Data tersimpan, tetapi foto gagal diunggah. Tambahkan lagi dengan membuka catatannya.");
    }
    onClose();
  }

  const photoUrl = entry && version ? `/rentals/photo/${entry.id}?v=${version}` : "";

  return (
    <Modal title={entry ? (readOnly ? "Detail sewa" : "Edit catatan sewa") : "Catat sewa harian"} error={error} saving={saving} onClose={onClose} onSave={save} onDelete={onDelete}>
      <fieldset className="rent-fields" disabled={readOnly}>
        <div className="form-grid-2">
          <Field label="Tanggal" type="date" value={v.workDate} onChange={(workDate) => set({ workDate })} />
          <Field label="Jenis alat" list="rent-equipment" value={v.equipment} onChange={(equipment) => set({ equipment })} />
        </div>
        <Field label="Kontraktor" list="rent-contractor" value={v.contractor} onChange={(contractor) => set({ contractor })} />
        <datalist id="rent-equipment">{unique([...list.map((e) => e.equipment), "EXCAVATOR PC200", "EXCAVATOR PC75", "DUMP TRUCK", "COLT DIESEL"]).map((x) => <option key={x} value={x} />)}</datalist>
        <datalist id="rent-contractor">{unique(list.map((e) => e.contractor)).map((x) => <option key={x} value={x} />)}</datalist>

        <div className="form-group">
          <span className="form-label">Plat nomor / kode unit {entry ? "" : "(boleh pilih beberapa)"}</span>
          {known.length > 0 && (
            <div className="rent-plates">
              {known.map((p) => (
                <button type="button" key={p} className={`filter-chip ${plates.includes(p) ? "active" : ""}`} aria-pressed={plates.includes(p)} onClick={() => toggle(p)}>{p}</button>
              ))}
            </div>
          )}
          <div className="rent-add">
            <input className="form-input" aria-label="Plat nomor baru" placeholder="mis. L 8123 EB (kosongkan bila tidak ada)" value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTyped(); } }} />
            <button type="button" className="btn btn-sm" onClick={addTyped}>Tambah</button>
          </div>
        </div>

        <div className="rent-times">
          <Field label="Mulai" type="time" value={v.startTime} onChange={(startTime) => set({ startTime })} />
          <Field label="Selesai" type="time" value={v.endTime} onChange={(endTime) => set({ endTime })} />
          <Field label="Istirahat dari" type="time" value={v.breakStart} onChange={(breakStart) => set({ breakStart })} />
          <Field label="Istirahat sampai" type="time" value={v.breakEnd} onChange={(breakEnd) => set({ breakEnd })} />
        </div>
        <label className="form-group">
          <span className="form-label">Hitungan hari</span>
          <select className="form-select" value={halfDay ? "half" : "full"} onChange={(e) => setHalf(e.target.value === "half")}>
            <option value="full">1 hari</option>
            <option value="half">½ hari</option>
          </select>
        </label>
        <p className="rent-sum">
          <b>{num(hours)} jam</b>{count > 1 && ` × ${count} unit = ${num(hours * count)} jam`}
        </p>
        <Field label="Catatan (opsional)" value={v.note} onChange={(note) => set({ note })} />
      </fieldset>

      {photoUrl && (
        <a href={photoUrl} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="sj-photo" src={photoUrl} alt="Foto surat jalan" />
        </a>
      )}
      {count > 1 ? <small>Foto surat jalan untuk beberapa unit ditambahkan per unit: ketuk catatannya setelah disimpan.</small>
        : photoUrl && !isAdmin ? null : (
          <label className="form-group">
            <span className="form-label">{photoUrl ? "Ganti foto surat jalan" : "Foto surat jalan (opsional)"}</span>
            <input className="form-input" type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0])} />
          </label>
        )}
    </Modal>
  );
}
