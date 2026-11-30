import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { UsersManager } from "./users-manager";

export const metadata = { title: "Kelola user — DocTracker" };

export default async function UsersPage() {
  const { user } = await requireSession();
  if (user.role !== "admin") redirect("/");
  return <UsersManager meId={user.id} />;
}
