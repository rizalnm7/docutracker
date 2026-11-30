"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Modal, Toasts, type ToastItem } from "@/components/ui";
import type { Result } from "@/lib/types";
import {
  createUser,
  deleteUser,
  listUsers,
  setUserBanned,
  setUserPassword,
  setUserRole,
  type UserRow,
} from "./actions";

type Dialog =
  | { kind: "create" }
  | { kind: "password"; u: UserRow }
  | null;

export function UsersManager({ meId }: { meId: string }) {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const tid = useRef(0);

  const notify = useCallback(
    (msg: string, type: ToastItem["type"] = "info") => {
      const id = ++tid.current;
      setToasts((t) => [...t, { id, msg, type }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
    },
    [],
  );

  const reload = useCallback(async () => {
    const r = await listUsers();
    if (r.ok) setUsers(r.data);
    else notify(r.error, "error");
    setLoading(false);
  }, [notify]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  async function exec(fn: () => Promise<Result<unknown>>, okMsg: string) {
    const r = await fn();
    if (r.ok) {
      notify(okMsg, "success");
      await reload();
    } else notify(r.error, "error");
    return r.ok;
  }

  return (
    <div className="app-shell" style={{ display: "block", overflow: "auto" }}>
      <div className="topbar">
        <div className="topbar-left">
          <span className="topbar-title">Kelola user</span>
          <span className="topbar-breadcrumb">{users.length} akun</span>
        </div>
        <div className="topbar-right">
          <Link className="btn btn-sm" href="/">
            ← Kembali
          </Link>
          <button className="btn btn-primary btn-sm" onClick={() => setDialog({ kind: "create" })}>
            + Tambah user
          </button>
        </div>
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Nama</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th style={{ width: 340 }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} style={{ padding: 24, textAlign: "center" }}>
                  Memuat…
                </td>
              </tr>
            ) : (
              users.map((u) => {
                const me = u.id === meId;
                return (
                  <tr key={u.id} style={{ cursor: "default" }}>
                    <td>
                      {u.name}
                      {me && <span style={{ color: "var(--text-3)" }}> (Anda)</span>}
                    </td>
                    <td>{u.email}</td>
                    <td>
                      <select
                        className="form-select"
                        value={u.role}
                        style={{ width: 100 }}
                        onChange={(e) =>
                          exec(() => setUserRole(u.id, e.target.value), "Role diubah.")
                        }
                      >
                        <option value="user">User</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td>
                      <span className={`badge ${u.banned ? "badge-reject" : "badge-approval"}`}>
                        {u.banned ? "Nonaktif" : "Aktif"}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button className="btn btn-sm" onClick={() => setDialog({ kind: "password", u })}>
                          Reset password
                        </button>
                        {!me && (
                          <>
                            <button
                              className="btn btn-sm"
                              onClick={() =>
                                exec(
                                  () => setUserBanned(u.id, !u.banned),
                                  u.banned ? "Akun diaktifkan." : "Akun dinonaktifkan.",
                                )
                              }
                            >
                              {u.banned ? "Aktifkan" : "Nonaktifkan"}
                            </button>
                            <button
                              className="btn btn-sm btn-danger"
                              onClick={() => {
                                if (confirm(`Hapus user "${u.name}" (${u.email})? Dokumen yang pernah dibuatnya tetap ada.`))
                                  exec(() => deleteUser(u.id), "User dihapus.");
                              }}
                            >
                              Hapus
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {dialog?.kind === "create" && (
        <CreateDialog
          onClose={() => setDialog(null)}
          onSubmit={async (v) => {
            if (await exec(() => createUser(v), "User ditambahkan.")) setDialog(null);
          }}
        />
      )}
      {dialog?.kind === "password" && (
        <PasswordDialog
          u={dialog.u}
          onClose={() => setDialog(null)}
          onSubmit={async (pw) => {
            if (await exec(() => setUserPassword(dialog.u.id, pw), "Password diubah. User harus login ulang."))
              setDialog(null);
          }}
        />
      )}
      <Toasts items={toasts} />
    </div>
  );
}

function CreateDialog({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (v: { name: string; email: string; password: string; role: string }) => Promise<void>;
}) {
  const [f, setF] = useState({ name: "", email: "", password: "", role: "user" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  return (
    <Modal
      title="Tambah user"
      maxWidth={420}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-sm" onClick={onClose}>Batal</button>
          <button
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onSubmit(f);
              setBusy(false);
            }}
          >
            Simpan
          </button>
        </>
      }
    >
      <div className="form-group">
        <label className="form-label">Nama</label>
        <input className="form-input" value={f.name} onChange={set("name")} />
      </div>
      <div className="form-group">
        <label className="form-label">Email</label>
        <input className="form-input" type="email" value={f.email} onChange={set("email")} />
      </div>
      <div className="form-group">
        <label className="form-label">Password awal (min. 8 karakter)</label>
        <input className="form-input" type="text" autoComplete="off" value={f.password} onChange={set("password")} />
      </div>
      <div className="form-group">
        <label className="form-label">Role</label>
        <select className="form-select" value={f.role} onChange={set("role")}>
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </select>
      </div>
    </Modal>
  );
}

function PasswordDialog({
  u,
  onClose,
  onSubmit,
}: {
  u: UserRow;
  onClose: () => void;
  onSubmit: (pw: string) => Promise<void>;
}) {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      title={`Reset password — ${u.name}`}
      maxWidth={420}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-sm" onClick={onClose}>Batal</button>
          <button
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onSubmit(pw);
              setBusy(false);
            }}
          >
            Simpan
          </button>
        </>
      }
    >
      <div className="form-group">
        <label className="form-label">Password baru untuk {u.email}</label>
        <input className="form-input" type="text" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} />
      </div>
      <p style={{ fontSize: 12, color: "var(--text-3)" }}>
        Semua sesi login user ini akan diakhiri. Sampaikan password baru lewat jalur aman.
      </p>
    </Modal>
  );
}
