"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { rentalEntries, rentalPhotos, rentalProjects } from "@/db/rental-schema";
import { AuthError, requireAdmin, requireUser, run } from "@/lib/guard";
import { workHours } from "@/lib/rental-calc";

const text = (label: string) => z.string().trim().min(1, `${label} wajib diisi`).max(300);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal wajib diisi");
const time = (label: string) => z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, `${label} wajib diisi`);
const optionalTime = z.union([z.literal(""), time("Jam istirahat")]);
const plate = z.string().trim().toUpperCase().max(30);

const projectInput = z.object({
  spkNumber: text("Nomor SPK"),
  name: text("Nama project"),
  work: text("Pekerjaan"),
  location: text("Lokasi"),
  supervisor: text("Supervisor"),
});

const entryFields = {
  projectId: z.uuid(),
  workDate: day,
  equipment: text("Jenis alat").transform((v) => v.toUpperCase()),
  contractor: text("Kontraktor").transform((v) => v.toUpperCase()),
  startTime: time("Jam mulai"),
  endTime: time("Jam selesai"),
  breakStart: optionalTime,
  breakEnd: optionalTime,
  halfDay: z.boolean(),
  note: z.string().trim().max(300),
};

type Times = { startTime: string; endTime: string; breakStart: string; breakEnd: string };
function checkTimes(e: Times) {
  if (e.endTime <= e.startTime) return "Jam selesai harus setelah jam mulai";
  if (Boolean(e.breakStart) !== Boolean(e.breakEnd)) return "Isi jam awal dan akhir istirahat, atau kosongkan keduanya";
  if (e.breakStart && e.breakEnd <= e.breakStart) return "Jam istirahat tidak valid";
  if (workHours(e) <= 0) return "Jumlah jam kerja nol";
}
const timesOk = (e: Times, ctx: z.RefinementCtx) => {
  const message = checkTimes(e);
  if (message) ctx.addIssue({ code: "custom", message });
};

/** Beberapa plat sekaligus = beberapa baris dengan jam yang sama. */
const newEntries = z.object({ ...entryFields, plates: z.array(plate).max(50) }).superRefine(timesOk);
const oneEntry = z.object({ ...entryFields, plate }).superRefine(timesOk);

const refresh = () => revalidatePath("/rentals", "layout");

export async function saveProject(id: string | null, input: unknown) {
  return run(async () => {
    // Petugas boleh membuat project baru; mengubah hanya admin.
    await (id ? requireAdmin() : requireUser());
    const data = projectInput.parse(input);
    const [row] = id
      ? await db.update(rentalProjects).set(data).where(eq(rentalProjects.id, z.uuid().parse(id))).returning({ id: rentalProjects.id })
      : await db.insert(rentalProjects).values(data).returning({ id: rentalProjects.id });
    refresh();
    return row.id;
  });
}

export async function addEntries(input: unknown) {
  return run(async () => {
    await requireUser();
    const { plates, ...data } = newEntries.parse(input);
    const unique = [...new Set(plates.filter(Boolean))];
    const rows = await db.insert(rentalEntries)
      .values((unique.length ? unique : [""]).map((p) => ({ ...data, plate: p })))
      .returning({ id: rentalEntries.id });
    refresh();
    return rows.map((r) => r.id);
  });
}

export async function updateEntry(id: string, input: unknown) {
  return run(async () => {
    await requireAdmin();
    const entryId = z.uuid().parse(id);
    await db.update(rentalEntries).set(oneEntry.parse(input)).where(eq(rentalEntries.id, entryId));
    refresh();
    return entryId;
  });
}

export async function removeRental(kind: "project" | "entry", id: string) {
  return run(async () => {
    await requireAdmin();
    const table = kind === "project" ? rentalProjects : rentalEntries;
    await db.delete(table).where(eq(table.id, z.uuid().parse(id)));
    refresh();
    return null;
  });
}

export async function saveRentalPhoto(form: FormData) {
  return run(async () => {
    const user = await requireUser();
    const entryId = z.uuid().parse(form.get("entryId"));
    const file = z.instanceof(Blob).refine((f) => f.size <= 900_000, "Foto terlalu besar").parse(form.get("photo"));
    const data = Buffer.from(await file.arrayBuffer());
    if (data[0] !== 0xff || data[1] !== 0xd8) throw new Error("File bukan gambar JPEG");
    // Petugas boleh menambah foto yang belum ada; mengganti foto hanya admin.
    const [old] = await db.select({ id: rentalPhotos.entryId }).from(rentalPhotos).where(eq(rentalPhotos.entryId, entryId));
    if (old && user.role !== "admin") throw new AuthError("Hanya admin yang boleh mengganti foto.");
    await db.insert(rentalPhotos).values({ entryId, data })
      .onConflictDoUpdate({ target: rentalPhotos.entryId, set: { data, updatedAt: new Date() } });
    refresh();
    return null;
  });
}
