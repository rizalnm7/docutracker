import { db } from "@/db";
import { rentalEntries, rentalProjects } from "@/db/rental-schema";
import { totals } from "@/lib/rental-calc";
import { requireSession } from "@/lib/session";
import { ProjectList } from "./project-list";

export const metadata = { title: "Rent Tracker — DocTracker" };

export default async function RentalsPage() {
  const { user } = await requireSession();
  const [projects, entries] = await Promise.all([
    db.select().from(rentalProjects),
    db.select().from(rentalEntries),
  ]);
  const rows = projects.map((p) => {
    const own = entries.filter((e) => e.projectId === p.id);
    return {
      id: p.id, spkNumber: p.spkNumber, name: p.name, work: p.work, location: p.location,
      contractors: [...new Set(own.map((e) => e.contractor))].join(", "),
      lastDate: own.reduce((max, e) => (e.workDate > max ? e.workDate : max), ""),
      ...totals(own),
    };
  });
  return <ProjectList user={{ name: user.name, role: user.role ?? "user" }} rows={rows} />;
}
