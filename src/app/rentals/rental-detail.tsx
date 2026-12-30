"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { exportRentalPDF } from "@/components/export-rental";
import { formatDateShort } from "@/lib/format";
import { clock, groups, num, restLabel, totals, workHours, type RentalEntry, type RentalProject } from "@/lib/rental-calc";
import { removeRental } from "./actions";
import { EntryForm, ProjectForm } from "./forms";

export function RentalDetail({ user, project, list, photos }: {
  user: { name: string; role: string };
  project: RentalProject;
  list: RentalEntry[];
  photos: Record<string, number>;
}) {
  const router = useRouter();
  const [modal, setModal] = useState<null | "edit" | "entry">(null);
  const [viewing, setViewing] = useState<RentalEntry | null>(null);
  const isAdmin = user.role === "admin";
  const all = totals(list);
  const newest = [...list].reverse();
  const dates = [...new Set(newest.map((e) => e.workDate))];

  async function remove(kind: "project" | "entry", id: string, label: string) {
    if (!confirm(`Hapus ${label}?`)) return;
    const r = await removeRental(kind, id);
    if (!r.ok) return alert(r.error);
    if (kind === "project") router.push("/rentals");
    else setViewing(null);
  }

  const open = (e: RentalEntry) => ({
    role: "button",
    tabIndex: 0,
    onClick: () => setViewing(e),
    onKeyDown: (k: React.KeyboardEvent) => {
      if (k.key === "Enter" || k.key === " ") { k.preventDefault(); setViewing(e); }
    },
  });

  return (
    <div className="app-shell">
      <Sidebar user={user} active="rentals" />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <span className="topbar-title">{project.spkNumber}</span>
            <Link className="topbar-breadcrumb" href="/rentals">← Daftar project</Link>
          </div>
          <div className="topbar-right">
            <button className="btn btn-sm" disabled={!list.length} onClick={() => exportRentalPDF(project, list).catch(() => alert("Export PDF gagal."))}>PDF</button>
            {isAdmin && <button className="btn btn-sm" onClick={() => setModal("edit")}>Edit project</button>}
            {isAdmin && <button className="btn btn-sm btn-danger" onClick={() => remove("project", project.id, "project ini beserta seluruh catatan sewanya")}>Hapus project</button>}
            <button className="btn btn-primary btn-sm" onClick={() => setModal("entry")}>Catat sewa</button>
          </div>
        </div>
        <div className="po-body">
          <dl className="po-info">
            <div><dt>Nama Project</dt><dd>{project.name}</dd></div>
            <div><dt>Pekerjaan</dt><dd>{project.work}</dd></div>
            <div><dt>Lokasi</dt><dd>{project.location}</dd></div>
            <div><dt>Supervisor</dt><dd>{project.supervisor}</dd></div>
            <div><dt>Total</dt><dd>{num(all.hours)} jam · {num(all.days)} hari</dd></div>
          </dl>

          {!list.length ? <p className="po-title">Belum ada catatan sewa. Klik “Catat sewa” untuk mulai.</p> : (
            <>
              <h2 className="po-title">Ringkasan alat</h2>
              <div className="po-cards">
                {groups(list).map((g) => (
                  <section key={g.key} className="po-card">
                    <header><b>{g.equipment}</b><span className="td-muted">{g.contractor}</span></header>
                    <div className="po-stats">
                      <div>Jam<strong>{num(g.hours)}</strong></div>
                      <div>Hari<strong>{num(g.days)}</strong></div>
                      <div>Unit<strong>{g.plates.length || "-"}</strong></div>
                    </div>
                    {g.plates.length > 0 && <p>{g.plates.join(", ")}</p>}
                  </section>
                ))}
              </div>

              <h2 className="po-title">Rekap harian</h2>
              <div className="po-recap rent-recap">
                <table className="rent-table">
                  <thead>
                    <tr>{["Tanggal", "Jenis Alat", "Plat / Unit", "Kontraktor", "Mulai", "Istirahat", "Selesai", "Jam", "Hari", "Catatan"].map((h) => <th key={h}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {newest.map((e) => (
                      <tr key={e.id} {...open(e)} role={undefined}>
                        <td>{formatDateShort(e.workDate)}</td>
                        <td>{e.equipment}</td>
                        <td>{e.plate || "-"}{photos[e.id] && <PhotoIcon />}</td>
                        <td>{e.contractor}</td>
                        <td>{clock(e.startTime)}</td>
                        <td>{restLabel(e)}</td>
                        <td>{clock(e.endTime)}</td>
                        <td>{num(workHours(e))}</td>
                        <td>{e.halfDay ? "½" : "1"}</td>
                        <td>{e.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="po-sj">
                {dates.map((date) => {
                  const rows = newest.filter((e) => e.workDate === date);
                  const t = totals(rows);
                  return (
                    <section key={date} className="po-card">
                      <header><b>{formatDateShort(date)}</b><span className="td-muted">{num(t.hours)} jam · {num(t.days)} hari</span></header>
                      {rows.map((e) => (
                        <div key={e.id} className="rent-row" {...open(e)}>
                          <b>{e.plate || e.equipment}{photos[e.id] && <PhotoIcon />}</b>
                          <span>{num(workHours(e))} jam{e.halfDay && " · ½ hari"}</span>
                          <small>{e.plate && `${e.equipment} · `}{e.contractor} · {clock(e.startTime)}–{clock(e.endTime)}</small>
                        </div>
                      ))}
                    </section>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
      {modal === "edit" && <ProjectForm project={project} onSaved={() => router.refresh()} onClose={() => setModal(null)} />}
      {modal === "entry" && <EntryForm projectId={project.id} list={list} isAdmin={isAdmin} onClose={() => setModal(null)} />}
      {viewing && (
        <EntryForm
          projectId={project.id}
          list={list}
          entry={viewing}
          version={photos[viewing.id]}
          isAdmin={isAdmin}
          onDelete={isAdmin ? () => remove("entry", viewing.id, `catatan ${viewing.plate || viewing.equipment} tanggal ${formatDateShort(viewing.workDate)}`) : undefined}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}

const PhotoIcon = () => (
  <svg className="sj-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" role="img" aria-label="Ada foto">
    <path d="M2 5h3l1-2h4l1 2h3v8H2z" />
    <circle cx="8" cy="9" r="2.25" />
  </svg>
);
