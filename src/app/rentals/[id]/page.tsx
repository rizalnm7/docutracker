import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { rentalEntries, rentalPhotos, rentalProjects } from "@/db/rental-schema";
import { byDate } from "@/lib/rental-calc";
import { requireSession } from "@/lib/session";
import { RentalDetail } from "../rental-detail";

export const metadata = { title: "Rekap sewa alat — DocTracker" };

export default async function RentalPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireSession();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) redirect("/rentals");
  const [[project], entries, photoRows] = await Promise.all([
    db.select().from(rentalProjects).where(eq(rentalProjects.id, id)),
    db.select().from(rentalEntries).where(eq(rentalEntries.projectId, id)),
    db.select({ id: rentalPhotos.entryId, updatedAt: rentalPhotos.updatedAt }).from(rentalPhotos)
      .innerJoin(rentalEntries, eq(rentalPhotos.entryId, rentalEntries.id))
      .where(eq(rentalEntries.projectId, id)),
  ]);
  if (!project) redirect("/rentals");
  const photos = Object.fromEntries(photoRows.map((p) => [p.id, p.updatedAt.getTime()]));
  return <RentalDetail user={{ name: user.name, role: user.role ?? "user" }} project={project} list={entries.sort(byDate)} photos={photos} />;
}
