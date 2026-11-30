import Link from "next/link";
import { redirect } from "next/navigation";
import { emailEnabled } from "@/lib/email";
import { getSession } from "@/lib/session";
import { ForgotForm } from "./forgot-form";

export const metadata = { title: "Lupa password — DocTracker" };

export default async function ForgotPasswordPage() {
  if (await getSession()) redirect("/");
  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <div className="sidebar-logo-dot" />
          Lupa password
        </div>
        {emailEnabled ? (
          <>
            <p className="login-tagline">
              Masukkan email akun Anda. Kami kirim tautan untuk membuat password baru.
            </p>
            <ForgotForm />
          </>
        ) : (
          <p className="login-tagline" style={{ marginBottom: 16 }}>
            Hubungi admin DocTracker untuk mereset password Anda. Admin dapat
            membuatkan password baru dari menu <b>Kelola user</b>.
          </p>
        )}
        <Link href="/login" style={{ fontSize: 12, color: "var(--accent)" }}>
          ← Kembali ke login
        </Link>
      </div>
    </div>
  );
}
