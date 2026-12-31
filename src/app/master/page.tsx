import { listDocTypes, listPeople } from "@/lib/queries";
import { requireSession } from "@/lib/session";
import { MasterData } from "./master-data";

export const metadata = { title: "Kontak & Jenis Dokumen — DocTracker" };

export default async function MasterPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { user } = await requireSession();
  const [{ tab }, people, types] = await Promise.all([searchParams, listPeople(), listDocTypes()]);
  return (
    <MasterData user={{ name: user.name, role: user.role ?? "user" }} tab={tab === "types" ? "types" : "contacts"} people={people} types={types} />
  );
}
