"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { materialDeliveries, materialOrders, materialPhotos } from "@/db/material-schema";
import { requireAdmin, requireUser, run } from "@/lib/guard";

const text = (label: string) => z.string().trim().min(1, `${label} wajib diisi`).max(300);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal wajib diisi");
const num = z.number().min(0, "Jumlah tidak boleh negatif");

const orderInput = z.object({
  supplier: text("Supplier"),
  project: text("Nama project"),
  poNumber: text("Nomor PO"),
  poDate: day,
  items: z.array(z.object({
    id: z.uuid(), name: text("Nama item"), unit: text("Unit"), qty: num,
    unit2: z.string().trim().max(20), ratio: num,
    variants: z.array(z.object({ id: z.uuid(), name: text("Nama produk turunan"), ratio: num })).optional(),
  })).min(1, "Minimal 1 item"),
});

const deliveryInput = z.object({
  orderId: z.uuid(),
  sjNumber: text("Nomor surat jalan"),
  sjDate: day,
  lines: z.record(z.uuid(), z.object({ qty: num, qty2: num })),
});

export async function saveOrder(id: string | null, input: unknown) {
  return run(async () => {
    await requireUser();
    const data = orderInput.parse(input);
    const [row] = id
      ? await db.update(materialOrders).set(data).where(eq(materialOrders.id, z.uuid().parse(id))).returning({ id: materialOrders.id })
      : await db.insert(materialOrders).values(data).returning({ id: materialOrders.id });
    revalidatePath("/materials");
    return row.id;
  });
}

export async function addDelivery(input: unknown) {
  return run(async () => {
    await requireUser();
    const [row] = await db.insert(materialDeliveries).values(deliveryInput.parse(input)).returning({ id: materialDeliveries.id });
    revalidatePath("/materials");
    return row.id;
  });
}

export async function removeMaterial(kind: "order" | "delivery", id: string) {
  return run(async () => {
    await requireAdmin();
    const table = kind === "order" ? materialOrders : materialDeliveries;
    await db.delete(table).where(eq(table.id, z.uuid().parse(id)));
    revalidatePath("/materials");
    return null;
  });
}

export async function savePhoto(form: FormData) {
  return run(async () => {
    await requireUser();
    const deliveryId = z.uuid().parse(form.get("deliveryId"));
    const file = z.instanceof(Blob).refine((f) => f.size <= 900_000, "Foto terlalu besar").parse(form.get("photo"));
    const data = Buffer.from(await file.arrayBuffer());
    if (data[0] !== 0xff || data[1] !== 0xd8) throw new Error("File bukan gambar JPEG");
    await db.insert(materialPhotos).values({ deliveryId, data })
      .onConflictDoUpdate({ target: materialPhotos.deliveryId, set: { data, updatedAt: new Date() } });
    revalidatePath("/materials", "layout");
    return null;
  });
}

export async function updateDelivery(id: string, input: unknown) {
  return run(async () => {
    await requireUser();
    const deliveryId = z.uuid().parse(id);
    const { sjNumber, sjDate, lines } = deliveryInput.parse(input);
    await db.update(materialDeliveries).set({ sjNumber, sjDate, lines }).where(eq(materialDeliveries.id, deliveryId));
    revalidatePath("/materials", "layout");
    return deliveryId;
  });
}
