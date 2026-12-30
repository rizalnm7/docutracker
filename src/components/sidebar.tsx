"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { initials } from "@/lib/format";

const navButton: React.CSSProperties = {
  width: "100%",
  background: "transparent",
  border: "none",
  textAlign: "left",
  font: "inherit",
  cursor: "pointer",
};

export function Sidebar({ user, active, onPeople, onTypes }: {
  user: { name: string; role: string };
  active: "documents" | "materials" | "rentals";
  onPeople?: () => void;
  onTypes?: () => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const isAdmin = user.role === "admin";

  async function logout() {
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <>
      <button className="menu-btn" aria-label="Buka menu" aria-expanded={open} onClick={() => setOpen(true)}>☰</button>
      {open && <div className="menu-backdrop" onClick={() => setOpen(false)} />}
      <aside
        className={`sidebar ${open ? "open" : ""}`}
        onClick={(e) => (e.target as Element).closest("a, button") && setOpen(false)}
      >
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
          <Link className={`nav-item ${active === "documents" ? "active" : ""}`} href="/">
            <svg className="nav-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M4 2h6l3 3v9a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1z" />
              <path d="M10 2v3h3" />
            </svg>
            Document Tracker
          </Link>
          <Link className={`nav-item ${active === "materials" ? "active" : ""}`} href="/materials">
            <svg className="nav-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M2 5l6-3 6 3v6l-6 3-6-3zM2 5l6 3 6-3M8 8v6" />
            </svg>
            Material Tracker
          </Link>
          <Link className={`nav-item ${active === "rentals" ? "active" : ""}`} href="/rentals">
            <svg className="nav-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M1.5 4h8v7h-8zM9.5 6.5H13l1.5 2V11h-5" />
              <circle cx="4.5" cy="12" r="1.5" />
              <circle cx="11.5" cy="12" r="1.5" />
            </svg>
            Rent Tracker
          </Link>
          <div className="nav-section-label" style={{ marginTop: 12 }}>
            Pengaturan
          </div>
          <button className="nav-item" style={navButton} onClick={onPeople ?? (() => router.push("/?open=people"))}>
            <svg className="nav-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="8" cy="5" r="2.5" />
              <path d="M2.5 13.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
            </svg>
            Kelola Kontak
          </button>
          <button className="nav-item" style={navButton} onClick={onTypes ?? (() => router.push("/?open=types"))}>
            <svg className="nav-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M2 2h12v12H2z" />
              <path d="M5 6h6M5 9h4" />
            </svg>
            Jenis Dokumen
          </button>
          {isAdmin && (
            <Link className="nav-item" href="/users">
              <svg className="nav-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <circle cx="6" cy="5" r="2.5" />
                <path d="M1.5 13.5c0-2.8 2-4.5 4.5-4.5s4.5 1.700 4.500 4.500M11 3.500a2.500 2.500 0 010 4.500M12.500 9.200c1.200.6 2 1.900 2 4.300" />
              </svg>
              Kelola User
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
    </>
  );
}
