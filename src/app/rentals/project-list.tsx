"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { formatDateShort } from "@/lib/format";
import { num } from "@/lib/rental-calc";
import { ProjectForm } from "./forms";

type Row = { id: string; spkNumber: string; name: string; work: string; location: string; contractors: string; lastDate: string; hours: number; days: number };
const columns = [
  ["spkNumber", "No SPK"], ["name", "Nama Project"], ["work", "Pekerjaan"], ["lastDate", "Terakhir"], ["hours", "Total"],
] as const;
type Key = (typeof columns)[number][0];

export function ProjectList({ user, rows }: { user: { name: string; role: string }; rows: Row[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: "lastDate", dir: -1 });
  const [adding, setAdding] = useState(false);

  const q = query.trim().toLowerCase();
  const shown = rows
    .filter((r) => [r.spkNumber, r.name, r.work, r.location, r.contractors].some((v) => v.toLowerCase().includes(q)))
    .sort((a, b) => sort.dir * String(a[sort.key]).localeCompare(String(b[sort.key]), "id", { numeric: true }));

  return (
    <div className="app-shell">
      <Sidebar user={user} active="rentals" />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <span className="topbar-title">Rent Tracker</span>
            <span className="topbar-breadcrumb">{shown.length} dari {rows.length} project</span>
          </div>
          <div className="topbar-right">
            <button className="btn btn-primary btn-sm" onClick={() => setAdding(true)}>Project baru</button>
          </div>
        </div>
        <div className="mat-head">
          <input className="form-input mat-search" type="search" aria-label="Cari project" placeholder="Cari No SPK, project, pekerjaan, atau kontraktor" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="table-container">
          <table className="po-table">
            <thead>
              <tr>
                {columns.map(([key, label]) => (
                  <th key={key} aria-sort={sort.key !== key ? "none" : sort.dir === 1 ? "ascending" : "descending"}>
                    <button onClick={() => setSort({ key, dir: sort.key === key && sort.dir === 1 ? -1 : 1 })}>
                      {label} {sort.key === key ? (sort.dir === 1 ? "▲" : "▼") : "↕"}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} onClick={() => router.push(`/rentals/${r.id}`)}>
                  <td><Link href={`/rentals/${r.id}`} onClick={(e) => e.stopPropagation()}>{r.spkNumber}</Link></td>
                  <td>{r.name}</td>
                  <td>{r.work}<div className="td-muted">{r.location}</div></td>
                  <td>{r.lastDate ? formatDateShort(r.lastDate) : "-"}</td>
                  <td>{num(r.hours)} jam · {num(r.days)} hari</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!shown.length && <p className="mat-head">{rows.length ? "Tidak ada project yang cocok." : "Belum ada project. Klik “Project baru” untuk mulai."}</p>}
        </div>
      </div>
      {adding && <ProjectForm onSaved={(id) => router.push(`/rentals/${id}`)} onClose={() => setAdding(false)} />}
    </div>
  );
}
