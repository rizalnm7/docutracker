"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deleteDocument, getHistory } from "@/app/actions";
import { authClient } from "@/lib/auth-client";
import { STATUSES } from "@/lib/constants";
import { formatDate, formatDateShort, initials, relativeTime } from "@/lib/format";
import type { DocRow, DocType, HistoryRow, Person } from "@/lib/types";
import { exportExcel, exportPDF } from "./export";
import { DocModal, DocTypeModal, PeopleModal, StatusModal } from "./modals";
import { Badge, ICON, Icon, Toasts, type ToastItem } from "./ui";

type SortCol = "doc_number" | "title" | "type" | "status" | "holder" | "updated_at";
type Filter = "all" | (typeof STATUSES)[number];
type ModalState =
  | null
  | { kind: "doc"; doc: DocRow | null }
  | { kind: "status"; doc: DocRow }
  | { kind: "people" }
  | { kind: "types" };

const SORT_KEYS: Record<SortCol, (d: DocRow) => string> = {
  doc_number: (d) => (d.docNumber || "").toLowerCase(),
  title: (d) => (d.title || "").toLowerCase(),
  type: (d) => (d.typeName || "").toLowerCase(),
  status: (d) => (d.currentStatus || "").toLowerCase(),
  holder: (d) => (d.holder?.name || "").toLowerCase(),
  updated_at: (d) => d.updatedAt || "",
};

const COLUMNS: { col: SortCol; label: string; width?: number }[] = [
  { col: "doc_number", label: "No. dokumen", width: 140 },
  { col: "title", label: "Judul" },
  { col: "type", label: "Jenis", width: 110 },
  { col: "status", label: "Status", width: 105 },
  { col: "holder", label: "Pemegang saat ini", width: 170 },
  { col: "updated_at", label: "Diperbarui", width: 120 },
];

export function DocumentTracker({
  user,
  docs,
  types,
  people,
}: {
  user: { name: string; role: string };
  docs: DocRow[];
  types: DocType[];
  people: Person[];
}) {
  const router = useRouter();
  const isAdmin = user.role === "admin";

  const [view, setView] = useState<"list" | "kanban">("list");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ col: SortCol; dir: "asc" | "desc" }>({
    col: "doc_number",
    dir: "desc",
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [history, setHistory] = useState<{
    docId: string;
    key: number;
    rows: HistoryRow[];
  } | null>(null);
  const [historyKey, setHistoryKey] = useState(0);
  const toastId = useRef(0);
  const exportRef = useRef<HTMLDivElement>(null);

  const notify = useCallback(
    (msg: string, type: ToastItem["type"] = "info") => {
      const id = ++toastId.current;
      setToasts((t) => [...t, { id, msg, type }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
    },
    [],
  );

  // Dokumen terpilih selalu diambil dari props terbaru (setelah revalidate).
  const selected = useMemo(
    () => docs.find((d) => d.id === selectedId) ?? null,
    [docs, selectedId],
  );

  // Muat riwayat saat dokumen dipilih / setelah status diubah.
  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    getHistory(selectedId).then((r) => {
      if (cancelled) return;
      if (r.ok) setHistory({ docId: selectedId, key: historyKey, rows: r.data });
      else notify(r.error, "error");
    });
    return () => {
      cancelled = true;
    };
  }, [selectedId, historyKey, notify]);

  // Tutup menu export saat klik di luar.
  useEffect(() => {
    if (!exportOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!exportRef.current?.contains(e.target as Node)) setExportOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [exportOpen]);

  const stats = useMemo(() => {
    const s: Record<string, number> = { total: docs.length };
    for (const st of STATUSES) s[st] = 0;
    for (const d of docs) if (d.currentStatus in s) s[d.currentStatus]++;
    return s;
  }, [docs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter((d) => {
      if (filter !== "all" && d.currentStatus !== filter) return false;
      if (!q) return true;
      return (
        d.title?.toLowerCase().includes(q) ||
        d.docNumber?.toLowerCase().includes(q) ||
        d.area?.toLowerCase().includes(q) ||
        d.holder?.name?.toLowerCase().includes(q) ||
        d.typeName?.toLowerCase().includes(q)
      );
    });
  }, [docs, filter, query]);

  const sorted = useMemo(() => {
    const key = SORT_KEYS[sort.col];
    return [...filtered].sort((a, b) => {
      const va = key(a);
      const vb = key(b);
      const cmp = va < vb ? -1 : va > vb ? 1 : 0;
      return sort.dir === "asc" ? cmp : -cmp;
    });
  }, [filtered, sort]);

  const grouped = useMemo(() => {
    const g: Record<string, DocRow[]> = {};
    for (const s of STATUSES) g[s] = [];
    for (const d of filtered) g[d.currentStatus]?.push(d);
    return g;
  }, [filtered]);

  const timeline =
    history && history.docId === selectedId ? history.rows : null;

  function toggleSort(col: SortCol) {
    setSort((s) =>
      s.col === col
        ? { col, dir: s.dir === "asc" ? "desc" : "asc" }
        : { col, dir: "asc" },
    );
  }

  async function handleExport(type: "excel" | "pdf") {
    setExportOpen(false);
    if (!sorted.length) return notify("Tidak ada data untuk diekspor.", "error");
    try {
      if (type === "excel") await exportExcel(sorted);
      else await exportPDF(sorted);
      notify(`Export ${type === "excel" ? "Excel" : "PDF"} berhasil.`, "success");
    } catch {
      notify("Export gagal.", "error");
    }
  }

  async function handleDelete(doc: DocRow) {
    if (!confirm(`Hapus dokumen "${doc.title}"? Riwayat statusnya juga akan terhapus.`))
      return;
    const r = await deleteDocument(doc.id);
    if (r.ok) {
      notify("Dokumen dihapus.", "success");
      setSelectedId(null);
    } else notify(r.error, "error");
  }

  async function logout() {
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  }

  const closeModal = useCallback(() => setModal(null), []);

  return (
    <div className="app-shell">
      {/* ── SIDEBAR ── */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <div className="sidebar-logo-dot" />
            DocTracker
          </div>
          <div className="sidebar-user">
            <div className="avatar">{initials(user.name)}</div>
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{user.name}</div>
              <div className="sidebar-user-role">
                {isAdmin ? "Admin" : "User"}
              </div>
            </div>
          </div>
        </div>
        <nav className="sidebar-nav">
          <div className="nav-section-label">Menu utama</div>
          <Link className="nav-item active" href="/">
            <svg className="nav-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M4 2h6l3 3v9a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1z" />
              <path d="M10 2v3h3" />
            </svg>
            Document tracker
          </Link>
          <div className="nav-section-label" style={{ marginTop: 12 }}>
            Pengaturan
          </div>
          <button className="nav-item" style={navButton} onClick={() => setModal({ kind: "people" })}>
            <svg className="nav-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="8" cy="5" r="2.5" />
              <path d="M2.5 13.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
            </svg>
            Kelola kontak
          </button>
          <button className="nav-item" style={navButton} onClick={() => setModal({ kind: "types" })}>
            <svg className="nav-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M2 2h12v12H2z" />
              <path d="M5 6h6M5 9h4" />
            </svg>
            Jenis dokumen
          </button>
          {isAdmin && (
            <Link className="nav-item" href="/users">
              <svg className="nav-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <circle cx="6" cy="5" r="2.5" />
                <path d="M1.5 13.5c0-2.8 2-4.5 4.5-4.5s4.5 1.700 4.500 4.500M11 3.500a2.500 2.500 0 010 4.500M12.500 9.200c1.200.6 2 1.900 2 4.300" />
              </svg>
              Kelola user
            </Link>
          )}
        </nav>
        <div className="sidebar-footer">
          <button className="btn-logout" onClick={logout}>
            <svg style={{ width: 14, height: 14 }} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M6 2H3a1 1 0 00-1 1v10a1 1 0 001 1h3M11 11l3-3-3-3M14 8H6" />
            </svg>
            Keluar
          </button>
        </div>
      </aside>

      {/* ── MAIN ── */}
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <span className="topbar-title">Document tracker</span>
            <span className="topbar-breadcrumb">
              {filter === "all"
                ? `${sorted.length} dokumen`
                : `${sorted.length} dokumen · filter: ${filter}`}
            </span>
          </div>
          <div className="topbar-right">
            <div className="view-toggle">
              <button
                className={`view-toggle-btn ${view === "list" ? "active" : ""}`}
                onClick={() => setView("list")}
              >
                List
              </button>
              <button
                className={`view-toggle-btn ${view === "kanban" ? "active" : ""}`}
                onClick={() => setView("kanban")}
              >
                Kanban
              </button>
            </div>
            <div style={{ position: "relative" }} ref={exportRef}>
              <button className="btn btn-sm" onClick={() => setExportOpen((o) => !o)}>
                <Icon d={ICON.download} size={13} />
                Export
              </button>
              {exportOpen && (
                <div className="export-menu">
                  <button onClick={() => handleExport("excel")}>Export ke Excel</button>
                  <button onClick={() => handleExport("pdf")}>Export ke PDF</button>
                </div>
              )}
            </div>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => setModal({ kind: "doc", doc: null })}
            >
              <Icon d={ICON.plus} size={13} stroke={2} />
              Dokumen baru
            </button>
          </div>
        </div>

        {/* Stats: Total + 7 status */}
        <div className="stats-bar">
          <StatCard
            label="Total"
            value={stats.total}
            active={filter === "all"}
            onClick={() => setFilter("all")}
          />
          {STATUSES.map((s) => (
            <StatCard
              key={s}
              label={s[0].toUpperCase() + s.slice(1)}
              dot={s}
              value={stats[s]}
              active={filter === s}
              onClick={() => setFilter(s)}
            />
          ))}
        </div>

        <div className="filter-bar">
          <div className="search-wrap">
            <svg className="search-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="6.5" cy="6.5" r="4" />
              <path d="M11 11l3 3" />
            </svg>
            <input
              className="search-input"
              type="text"
              placeholder="Cari dokumen, nomor, area, pemegang..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
          {view === "list" ? (
            <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
              <div className="table-container">
                <table style={{ tableLayout: "fixed", width: "100%" }}>
                  <colgroup>
                    {COLUMNS.map((c) => (
                      <col key={c.col} style={c.width ? { width: c.width } : undefined} />
                    ))}
                    <col style={{ width: 60 }} />
                  </colgroup>
                  <thead>
                    <tr>
                      {COLUMNS.map((c) => (
                        <th
                          key={c.col}
                          onClick={() => toggleSort(c.col)}
                          style={{
                            cursor: "pointer",
                            userSelect: "none",
                            whiteSpace: "nowrap",
                            color: sort.col === c.col ? "var(--text)" : undefined,
                          }}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center" }}>
                            {c.label}
                            <SortIcon active={sort.col === c.col} dir={sort.dir} />
                          </span>
                        </th>
                      ))}
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.length === 0 ? (
                      <tr>
                        <td colSpan={7}>
                          <div className="empty-state">
                            <svg className="empty-icon" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.2">
                              <path d="M10 5h14l7 7v23H10V5z" />
                              <path d="M24 5v7h7" />
                              <path d="M15 18h10M15 23h7" />
                            </svg>
                            <div className="empty-title">Tidak ada dokumen</div>
                            <div className="empty-sub">
                              Coba ubah filter atau tambah dokumen baru
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      sorted.map((d) => (
                        <tr
                          key={d.id}
                          onClick={() => setSelectedId(d.id)}
                          className={selectedId === d.id ? "active-row" : ""}
                        >
                          <td className="td-mono" style={{ whiteSpace: "nowrap" }}>
                            {d.docNumber || "—"}
                          </td>
                          <td>{d.title}</td>
                          <td style={{ whiteSpace: "nowrap" }}>{d.typeName || "—"}</td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            <Badge status={d.currentStatus} />
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            {d.holder?.name || <span className="td-muted">—</span>}
                          </td>
                          <td className="td-muted" style={{ whiteSpace: "nowrap" }}>
                            {relativeTime(d.updatedAt)}
                          </td>
                          <td>
                            <button
                              className="btn-icon"
                              title="Edit"
                              onClick={(e) => {
                                e.stopPropagation();
                                setModal({ kind: "doc", doc: d });
                              }}
                            >
                              <Icon d={ICON.edit} size={13} />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {selected && (
                <DetailPanel
                  doc={selected}
                  timeline={timeline}
                  isAdmin={isAdmin}
                  onClose={() => setSelectedId(null)}
                  onStatus={() => setModal({ kind: "status", doc: selected })}
                  onEdit={() => setModal({ kind: "doc", doc: selected })}
                  onDelete={() => handleDelete(selected)}
                />
              )}
            </div>
          ) : (
            <div style={{ flex: 1, overflow: "hidden" }}>
              <div className="kanban-board">
                {STATUSES.map((status) => (
                  <div className="kanban-col" key={status}>
                    <div className="kanban-col-header">
                      <span className="kanban-col-title">
                        <Badge status={status} />
                      </span>
                      <span className="kanban-count">{grouped[status].length}</span>
                    </div>
                    <div className="kanban-cards">
                      {grouped[status].length ? (
                        grouped[status].map((d) => (
                          <div
                            className="kanban-card"
                            key={d.id}
                            onClick={() => {
                              setSelectedId(d.id);
                              setView("list");
                            }}
                          >
                            <div className="kanban-card-title">{d.title}</div>
                            <div className="kanban-card-meta">
                              <span className="td-mono" style={{ fontSize: 10 }}>
                                {d.docNumber || "—"}
                              </span>
                              {d.area ? (
                                <span className="area-pill" style={{ fontSize: 10 }}>
                                  {d.area}
                                </span>
                              ) : (
                                <span />
                              )}
                            </div>
                            {d.submitter?.name && (
                              <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 5 }}>
                                {d.submitter.name}
                              </div>
                            )}
                            {d.holder?.name && (
                              <div style={{ fontSize: 11, color: "var(--text-2)", marginTop: 2 }}>
                                {d.holder.name}
                              </div>
                            )}
                          </div>
                        ))
                      ) : (
                        <div style={{ padding: 16, textAlign: "center", fontSize: 12, color: "var(--text-3)" }}>
                          Kosong
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── MODALS ── */}
      {modal?.kind === "doc" && (
        <DocModal
          // key → state form di-reset tiap buka dokumen berbeda
          key={modal.doc?.id ?? "new"}
          doc={modal.doc}
          types={types}
          people={people}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            if (modal.doc && modal.doc.id === selectedId) setHistoryKey((k) => k + 1);
          }}
          notify={notify}
        />
      )}
      {modal?.kind === "status" && (
        <StatusModal
          key={modal.doc.id}
          doc={modal.doc}
          people={people}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            setHistoryKey((k) => k + 1);
          }}
          notify={notify}
        />
      )}
      {modal?.kind === "people" && (
        <PeopleModal
          people={people}
          isAdmin={isAdmin}
          onClose={closeModal}
          onChanged={() => {}}
          notify={notify}
        />
      )}
      {modal?.kind === "types" && (
        <DocTypeModal
          types={types}
          isAdmin={isAdmin}
          onClose={closeModal}
          onChanged={() => {}}
          notify={notify}
        />
      )}

      <Toasts items={toasts} />
    </div>
  );
}

/* ───────── Sub-komponen ───────── */

const navButton: React.CSSProperties = {
  width: "100%",
  background: "transparent",
  border: "none",
  textAlign: "left",
  font: "inherit",
  cursor: "pointer",
};

function StatCard({
  label,
  value,
  dot,
  active,
  onClick,
}: {
  label: string;
  value: number;
  dot?: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <div className={`stat-card ${active ? "stat-active" : ""}`} onClick={onClick}>
      <div className="stat-label">
        {dot && <span className={`stat-dot dot-${dot}`} />}
        {label}
      </div>
      <div className="stat-value">{value}</div>
    </div>
  );
}

function SortIcon({ active, dir }: { active: boolean; dir: "asc" | "desc" }) {
  const style: React.CSSProperties = {
    width: 11,
    height: 11,
    marginLeft: 4,
    verticalAlign: "middle",
    flexShrink: 0,
    opacity: active ? 0.8 : 0.25,
  };
  const path = !active
    ? "M5 1v12M2 4l3-3 3 3M2 10l3 3 3-3"
    : dir === "asc"
      ? "M5 1v12M2 4l3-3 3 3"
      : "M5 1v12M2 10l3 3 3-3";
  return (
    <svg style={style} viewBox="0 0 10 14" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d={path} />
    </svg>
  );
}

function DetailPanel({
  doc,
  timeline,
  isAdmin,
  onClose,
  onStatus,
  onEdit,
  onDelete,
}: {
  doc: DocRow;
  timeline: HistoryRow[] | null;
  isAdmin: boolean;
  onClose: () => void;
  onStatus: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="detail-panel">
      <div className="detail-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
          <div>
            <div className="detail-title">{doc.title}</div>
            <div className="detail-sub">
              {[doc.docNumber, doc.typeName].filter(Boolean).join(" · ")}
            </div>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Tutup">
            <Icon d={ICON.close} />
          </button>
        </div>
      </div>
      <div className="detail-body">
        <div className="detail-section-title">Info dokumen</div>
        <Row k="Jenis" v={doc.typeName} />
        <Row k="Area" v={doc.area} />
        <Row k="Tgl submit" v={doc.submitDate ? formatDateShort(doc.submitDate) : null} />
        <Row k="Dibuat oleh" v={doc.submitter?.name} />

        <div className="detail-section-title">Pemegang saat ini</div>
        <Row k="Nama" v={doc.holder?.name} />
        <Row k="Jabatan" v={doc.holder?.position} />
        <Row k="Divisi" v={doc.holder?.division} />

        <div className="detail-section-title">Perjalanan dokumen</div>
        <div className="status-timeline">
          {timeline === null ? (
            <div className="page-loading" style={{ height: 80 }}>
              <span className="loading-spinner" />
            </div>
          ) : timeline.length === 0 ? (
            <div className="text-muted">Belum ada riwayat status.</div>
          ) : (
            timeline.map((h, i) => {
              const isLast = i === timeline.length - 1;
              return (
                <div className="timeline-step" key={h.id}>
                  <div className="timeline-left">
                    <div className={`timeline-dot ${isLast ? "active" : "done"}`} />
                    {!isLast && <div className="timeline-line" />}
                  </div>
                  <div className="timeline-content">
                    <div className="timeline-status">
                      <Badge status={h.status} small />
                    </div>
                    <div className="timeline-meta">{formatDate(h.changedAt)}</div>
                    {h.holderName && (
                      <div className="timeline-holder">
                        {h.holderName}
                        {h.holderPosition ? ` · ${h.holderPosition}` : ""}
                      </div>
                    )}
                    {h.notes && (
                      <div className="timeline-meta" style={{ marginTop: 2, fontStyle: "italic" }}>
                        &ldquo;{h.notes}&rdquo;
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
      <div className="detail-actions">
        <button className="btn btn-sm" style={{ justifyContent: "center" }} onClick={onStatus}>
          Update status
        </button>
        <div style={{ display: "flex", gap: 6 }}>
          <button className="btn btn-sm" style={{ flex: 1, justifyContent: "center" }} onClick={onEdit}>
            Edit
          </button>
          {isAdmin && (
            <button
              className="btn btn-sm btn-danger"
              style={{ flex: 1, justifyContent: "center" }}
              onClick={onDelete}
            >
              Hapus
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v?: string | null }) {
  return (
    <div className="detail-row">
      <span className="detail-key">{k}</span>
      <span className="detail-val">{v || "—"}</span>
    </div>
  );
}
