import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { LoginForm } from "./login-form";

export const metadata = { title: "Login — DocTracker" };

export default async function LoginPage() {
  if (await getSession()) redirect("/");
  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <div className="sidebar-logo-dot" />
          DocTracker
        </div>
        <p className="login-tagline">Sistem manajemen dokumen internal</p>
        <LoginForm />
      </div>
    </div>
  );
}
