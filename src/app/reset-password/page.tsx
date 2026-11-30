import Link from "next/link";
import { ResetForm } from "./reset-form";

export const metadata = { title: "Password baru — DocTracker" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { token, error } = await searchParams;
  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <div className="sidebar-logo-dot" />
          Password baru
        </div>
        {token && !error ? (
          <>
            <p className="login-tagline">Masukkan password baru Anda.</p>
            <ResetForm token={token} />
          </>
        ) : (
          <>
            <p className="login-tagline" style={{ marginBottom: 16 }}>
              Tautan reset tidak valid atau sudah kedaluwarsa.
            </p>
            <Link href="/forgot-password" style={{ fontSize: 12, color: "var(--accent)" }}>
              Minta tautan baru
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
