"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { register } from "./actions";

const fields = [["name", "Nama", "text"], ["email", "Email", "email"], ["password", "Password (min. 8 karakter)", "password"], ["code", "Kode undangan", "password"]] as const;

export function RegisterForm() {
  const router = useRouter();
  const [data, setData] = useState({ name: "", email: "", password: "", code: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const message = await register(data);
    if (message) {
      setError(message);
      return setBusy(false);
    }
    const { error } = await authClient.signIn.email({ email: data.email, password: data.password });
    router.replace(error ? "/login" : "/materials");
    router.refresh();
  }

  return (
    <form className="login-form" onSubmit={onSubmit}>
      {error && <div className="login-error show">{error}</div>}
      {fields.map(([key, label, type]) => (
        <label key={key} className="form-group">
          <span className="form-label">{label}</span>
          <input className="form-input" type={type} required value={data[key]} onChange={(e) => setData({ ...data, [key]: e.target.value })} />
        </label>
      ))}
      <button className="btn btn-primary" type="submit" disabled={busy} style={{ width: "100%", justifyContent: "center" }}>{busy ? "Mendaftar..." : "Daftar"}</button>
      <Link href="/login" style={{ fontSize: 12, color: "var(--accent)", alignSelf: "center" }}>Sudah punya akun? Masuk</Link>
    </form>
  );
}
