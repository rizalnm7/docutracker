"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { formatDateShort } from "@/lib/format";
import { OrderForm } from "./material-tracker";

type Row = { id: string; poNumber: string; supplier: string; project: string; poDate: string; progress: number };
const columns = [
  ["poNumber", "No PO"], ["supplier", "Supplier"], ["project", "Nama Project"], ["poDate", "Tanggal PO"], ["progress", "Progres"],
] as const;
type Key = (typeof columns)[number][0];

export function OrderList({ user, rows }: { user: { name: string; role: string }; rows: Row[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: "poDate", dir: -1 });
  const [adding, setAdding] = useState(false);

  const q = query.trim().toLowerCase();
  const shown = rows
    .filter((r) => [r.poNumber, r.supplier, r.project, r.poDate, formatDateShort(r.poDate), r.poDate.split("-").reverse().join("/")]
      .some((v) => v.toLowerCase().includes(q)))
    .sort((a, b) => sort.dir * String(a[sort.key]).localeCompare(String(b[sort.key]), "id", { numeric: true }));

  return (
    <div className="app-shell">
      <Sidebar user={user} active="materials" />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <span className="topbar-title">Material Tracker</span>
            <span className="topbar-breadcrumb">{shown.length} dari {rows.length} PO</span>
          </div>
          <div className="topbar-right">
            <button className="btn btn-primary btn-sm" onClick={() => setAdding(true)}>PO baru</button>
          </div>
        </div>
        <div className="mat-head">
          <input className="form-input mat-search" type="search" aria-label="Cari PO" placeholder="Cari No PO, supplier, project, atau tanggal" value={query} onChange={(e) => setQuery(e.target.value)} />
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
                <tr key={r.id} onClick={() => router.push(`/materials/${r.id}`)}>
                  <td><Link href={`/materials/${r.id}`} onClick={(e) => e.stopPropagation()}>{r.poNumber}</Link></td>
                  <td>{r.supplier}</td>
                  <td>{r.project}</td>
                  <td>{formatDateShort(r.poDate)}</td>
                  <td>
                    <div className={`bar ${r.progress === 100 ? "done" : ""}`}><i style={{ width: `${r.progress}%` }} /></div>
                    <small>{r.progress === 100 ? "Selesai" : `${r.progress}%`}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!shown.length && <p className="mat-head">{rows.length ? "Tidak ada PO yang cocok." : "Belum ada PO. Klik “PO baru” untuk mulai."}</p>}
        </div>
      </div>
      {adding && <OrderForm onSaved={(id) => router.push(`/materials/${id}`)} onClose={() => setAdding(false)} />}
    </div>
  );
}
