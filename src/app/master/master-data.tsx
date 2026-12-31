"use client";

import { useState } from "react";
import Link from "next/link";
import { createDocType, createPerson, deleteDocType, deletePerson, updateDocType, updatePerson } from "@/app/actions";
import { Sidebar } from "@/components/sidebar";
import type { DocType, Person } from "@/lib/types";
import { Field, Modal } from "../materials/material-tracker";

type Values = Record<string, string>;
const config = {
  contacts: {
    title: "Kelola Kontak", noun: "kontak",
    fields: [["name", "Nama"], ["position", "Jabatan"], ["division", "Divisi"], ["phone", "Telepon"]],
    create: createPerson, update: updatePerson, remove: deletePerson,
  },
  types: {
    title: "Jenis Dokumen", noun: "jenis dokumen",
    fields: [["name", "Nama"], ["description", "Keterangan"]],
    create: createDocType, update: updateDocType, remove: deleteDocType,
  },
};

export function MasterData({ user, tab, people, types }: {
  user: { name: string; role: string }; tab: "contacts" | "types"; people: Person[]; types: DocType[];
}) {
  const c = config[tab];
  const rows = (tab === "contacts" ? people : types) as unknown as (Record<string, string | null> & { id: string })[];
  const [query, setQuery] = useState("");
  const [form, setForm] = useState<{ id?: string; values: Values } | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const shown = rows.filter((r) => c.fields.some(([k]) => (r[k] ?? "").toLowerCase().includes(query.trim().toLowerCase())));

  const open = (row?: (typeof rows)[number]) => {
    setError("");
    setForm({ id: row?.id, values: Object.fromEntries(c.fields.map(([k]) => [k, row?.[k] ?? ""])) });
  };

  async function save() {
    if (!form) return;
    setSaving(true);
    const r = form.id ? await c.update(form.id, form.values) : await c.create(form.values);
    setSaving(false);
    if (!r.ok) return setError(r.error);
    setForm(null);
  }

  async function remove(id: string, name: string) {
    const warning = tab === "contacts" ? " Nama ini juga akan dikosongkan dari dokumen dan riwayatnya." : "";
    if (!confirm(`Hapus ${c.noun} “${name}”?${warning}`)) return;
    const r = await c.remove(id);
    if (!r.ok) alert(r.error);
  }

  return (
    <div className="app-shell">
      <Sidebar user={user} active={tab} />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <span className="topbar-title">{c.title}</span>
            <span className="topbar-breadcrumb">{shown.length} data</span>
          </div>
          <div className="topbar-right">
            <button className="btn btn-primary btn-sm" onClick={() => open()}>Tambah {c.noun}</button>
          </div>
        </div>
        <div className="mat-head">
          <Link className={`btn btn-sm ${tab === "contacts" ? "btn-primary" : ""}`} href="/master?tab=contacts" onClick={() => setQuery("")}>Kontak ({people.length})</Link>
          <Link className={`btn btn-sm ${tab === "types" ? "btn-primary" : ""}`} href="/master?tab=types" onClick={() => setQuery("")}>Jenis Dokumen ({types.length})</Link>
          <input className="form-input mat-search" type="search" aria-label="Cari" placeholder={`Cari ${c.noun}`} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="table-container">
          <table className="rent-style">
            <thead>
              <tr>{c.fields.map(([k, label]) => <th key={k}>{label}</th>)}<th>Aksi</th></tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  {c.fields.map(([k, label]) => <td key={k} data-label={label}>{r[k] || "—"}</td>)}
                  <td data-label="Aksi">
                    <span>
                      <button className="btn btn-sm" onClick={() => open(r)}>Edit</button>{" "}
                      {user.role === "admin" && <button className="btn btn-sm btn-danger" onClick={() => remove(r.id, r.name ?? "")}>Hapus</button>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!shown.length && <p className="mat-head">Tidak ada data.</p>}
        </div>
      </div>
      {form && (
        <Modal title={`${form.id ? "Edit" : "Tambah"} ${c.noun}`} error={error} saving={saving} onClose={() => setForm(null)} onSave={save}>
          {c.fields.map(([k, label]) => (
            <Field key={k} label={label} value={form.values[k]} onChange={(v) => setForm({ ...form, values: { ...form.values, [k]: v } })} />
          ))}
        </Modal>
      )}
    </div>
  );
}
