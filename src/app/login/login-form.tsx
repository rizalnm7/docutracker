"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Email dan password wajib diisi.");
      return;
    }
    setLoading(true);
    const { error } = await authClient.signIn.email({
      email: email.trim(),
      password,
    });
    if (error) {
      setError(
        error.code === "BANNED_USER"
          ? "Akun ini dinonaktifkan. Hubungi admin."
          : "Email atau password salah. Silakan coba lagi.",
      );
      setLoading(false);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <form className="login-form" onSubmit={onSubmit}>
      {error && <div className="login-error show">{error}</div>}
      <div className="form-group">
        <label className="form-label" htmlFor="email">
          Email
        </label>
        <input
          className="form-input"
          type="email"
          id="email"
          placeholder="nama@perusahaan.com"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="password">
          Password
        </label>
        <input
          className="form-input"
          type="password"
          id="password"
          placeholder="••••••••"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <Link href="/forgot-password" style={{ fontSize: 12, color: "var(--accent)", alignSelf: "flex-end" }}>
        Lupa password?
      </Link>
      <button
        className="btn btn-primary"
        type="submit"
        disabled={loading}
        style={{ width: "100%", justifyContent: "center", marginTop: 4 }}
      >
        {loading ? (
          <>
            <span className="loading-spinner" /> Masuk...
          </>
        ) : (
          "Masuk"
        )}
      </button>
      <Link href="/register" style={{ fontSize: 12, color: "var(--accent)", alignSelf: "center" }}>
        Belum punya akun? Daftar
      </Link>
    </form>
  );
}
