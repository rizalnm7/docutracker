"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) return setError("Password minimal 8 karakter.");
    if (pw !== pw2) return setError("Konfirmasi password tidak sama.");
    setError("");
    setLoading(true);
    const { error } = await authClient.resetPassword({ newPassword: pw, token });
    if (error) {
      setLoading(false);
      return setError("Tautan tidak valid atau sudah kedaluwarsa.");
    }
    router.replace("/login");
  }

  return (
    <form className="login-form" onSubmit={onSubmit}>
      {error && <div className="login-error show">{error}</div>}
      <div className="form-group">
        <label className="form-label" htmlFor="pw">Password baru</label>
        <input className="form-input" id="pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="pw2">Ulangi password</label>
        <input className="form-input" id="pw2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
      </div>
      <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: "100%", justifyContent: "center" }}>
        {loading ? "Menyimpan..." : "Simpan password"}
      </button>
    </form>
  );
}
