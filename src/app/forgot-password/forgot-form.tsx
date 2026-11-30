"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function ForgotForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return setError("Email wajib diisi.");
    setError("");
    setLoading(true);
    const { error } = await authClient.requestPasswordReset({
      email: email.trim(),
      redirectTo: "/reset-password",
    });
    setLoading(false);
    if (error) return setError("Gagal mengirim permintaan. Coba lagi nanti.");
    setSent(true);
  }

  if (sent)
    return (
      <p className="login-tagline" style={{ marginBottom: 16 }}>
        Jika email terdaftar, tautan reset password sudah dikirim. Cek inbox
        (dan folder spam). Tautan berlaku 1 jam.
      </p>
    );

  return (
    <form className="login-form" onSubmit={onSubmit} style={{ marginBottom: 16 }}>
      {error && <div className="login-error show">{error}</div>}
      <div className="form-group">
        <label className="form-label" htmlFor="email">Email</label>
        <input
          className="form-input"
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: "100%", justifyContent: "center" }}>
        {loading ? "Mengirim..." : "Kirim tautan reset"}
      </button>
    </form>
  );
}
