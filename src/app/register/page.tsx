import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { RegisterForm } from "./register-form";

export const metadata = { title: "Daftar — DocTracker" };

export default async function RegisterPage() {
  if (await getSession()) redirect("/");
  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <div className="sidebar-logo-dot" />
          DocTracker
        </div>
        <p className="login-tagline">Sistem manajemen dokumen internal</p>
        <RegisterForm />
      </div>
    </div>
  );
}
