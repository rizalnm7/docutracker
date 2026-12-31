"use server";

import { desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import {
  documentStatusHistory,
  documentTypes,
  documents,
  people,
} from "@/db/schema";
import { STATUSES } from "@/lib/constants";
import { listHistory } from "@/lib/queries";
import { AuthError, requireAdmin, requireUser, run } from "@/lib/guard";
import type { HistoryRow, Result } from "@/lib/types";

/* ── Skema input ── */

const emptyToNull = (v: unknown) =>
  typeof v === "string" ? v.trim() || null : v;
const optText = z.preprocess(emptyToNull, z.string().max(500).nullable());
const optUuid = z.preprocess(emptyToNull, z.uuid().nullable());
const optDate = z.preprocess(
  emptyToNull,
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid").nullable(),
);
const statusEnum = z.enum(STATUSES, { error: "Status tidak valid" });

const documentInput = z.object({
  title: z.string().trim().min(1, "Judul wajib diisi").max(1000),
  docNumber: optText,
  documentTypeId: z.uuid("Jenis dokumen wajib dipilih"),
  area: optText,
  currentStatus: statusEnum,
  currentHolderId: optUuid,
  submitDate: optDate,
  submittedBy: optUuid,
});

const statusInput = z.object({
  documentId: z.uuid(),
  status: statusEnum,
  holderId: optUuid, // null = pakai pemegang sebelumnya
  changedAt: z.iso.datetime({ message: "Tanggal/waktu tidak valid" }),
  notes: optText,
});

const personInput = z.object({
  name: z.string().trim().min(1, "Nama kontak wajib diisi").max(200),
  position: optText,
  division: optText,
  phone: optText,
});

const docTypeInput = z.object({
  name: z.string().trim().min(1, "Nama jenis dokumen wajib diisi").max(100),
  description: optText,
});

/** Sinkronkan documents.current_* dengan riwayat terbaru (berdasarkan changed_at). */
async function syncCurrent(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  documentId: string,
) {
  const [latest] = await tx
    .select()
    .from(documentStatusHistory)
    .where(eq(documentStatusHistory.documentId, documentId))
    .orderBy(desc(documentStatusHistory.changedAt))
    .limit(1);
  if (!latest) return;
  await tx
    .update(documents)
    .set({
      currentStatus: latest.status,
      currentHolderId: latest.holderId,
      updatedAt: new Date(),
    })
    .where(eq(documents.id, documentId));
}

/* ── Dokumen ── */

export async function createDocument(input: unknown) {
  return run(async () => {
    const user = await requireUser();
    const v = documentInput.parse(input);
    return db.transaction(async (tx) => {
      const [doc] = await tx
        .insert(documents)
        .values({ ...v, createdBy: user.id })
        .returning({ id: documents.id });
      await tx.insert(documentStatusHistory).values({
        documentId: doc.id,
        status: v.currentStatus,
        holderId: v.currentHolderId,
        notes: "Dokumen dibuat",
        changedBy: user.id,
        changedAt: v.submitDate ? new Date(`${v.submitDate}T00:00:00Z`) : new Date(),
      });
      revalidatePath("/");
      return { id: doc.id };
    });
  });
}

export async function updateDocument(id: string, input: unknown) {
  return run(async () => {
    const user = await requireUser();
    const docId = z.uuid().parse(id);
    const v = documentInput.parse(input);
    await db.transaction(async (tx) => {
      const [prev] = await tx
        .select()
        .from(documents)
        .where(eq(documents.id, docId));
      if (!prev) throw new AuthError("Dokumen tidak ditemukan.");

      await tx
        .update(documents)
        .set({ ...v, updatedAt: new Date() })
        .where(eq(documents.id, docId));

      // Jika status/pemegang diubah lewat form edit, catat di riwayat
      // supaya timeline tetap konsisten dengan data dokumen.
      if (
        prev.currentStatus !== v.currentStatus ||
        prev.currentHolderId !== v.currentHolderId
      ) {
        await tx.insert(documentStatusHistory).values({
          documentId: docId,
          status: v.currentStatus,
          holderId: v.currentHolderId,
          notes: "Diubah lewat edit dokumen",
          changedBy: user.id,
        });
      }
    });
    revalidatePath("/");
  });
}

export async function deleteDocument(id: string) {
  return run(async () => {
    await requireAdmin();
    await db.delete(documents).where(eq(documents.id, z.uuid().parse(id)));
    revalidatePath("/");
  });
}

/* ── Riwayat status ── */

export async function addStatusHistory(input: unknown) {
  return run(async () => {
    const user = await requireUser();
    const v = statusInput.parse(input);
    await db.transaction(async (tx) => {
      const [doc] = await tx
        .select({ holder: documents.currentHolderId })
        .from(documents)
        .where(eq(documents.id, v.documentId));
      if (!doc) throw new AuthError("Dokumen tidak ditemukan.");

      await tx.insert(documentStatusHistory).values({
        documentId: v.documentId,
        status: v.status,
        holderId: v.holderId ?? doc.holder,
        notes: v.notes,
        changedBy: user.id,
        changedAt: new Date(v.changedAt),
      });
      await syncCurrent(tx, v.documentId);
    });
    revalidatePath("/");
  });
}

export async function getHistory(
  documentId: string,
): Promise<Result<HistoryRow[]>> {
  return run(async () => {
    await requireUser();
    return listHistory(z.uuid().parse(documentId));
  });
}

/* ── Kontak ── */

export async function createPerson(input: unknown) {
  return run(async () => {
    const user = await requireUser();
    const v = personInput.parse(input);
    await db.insert(people).values({ ...v, createdBy: user.id });
    revalidatePath("/");
  });
}

export async function deletePerson(id: string) {
  return run(async () => {
    await requireAdmin();
    await db.delete(people).where(eq(people.id, z.uuid().parse(id)));
    revalidatePath("/");
  });
}

/* ── Jenis dokumen ── */

export async function createDocType(input: unknown) {
  return run(async () => {
    const user = await requireUser();
    const v = docTypeInput.parse(input);
    await db.insert(documentTypes).values({ ...v, createdBy: user.id });
    revalidatePath("/");
  });
}

export async function deleteDocType(id: string) {
  return run(async () => {
    await requireAdmin();
    const typeId = z.uuid().parse(id);
    const [used] = await db.select({ id: documents.id }).from(documents).where(eq(documents.documentTypeId, typeId)).limit(1);
    if (used) throw new AuthError("Jenis ini masih dipakai dokumen, jadi tidak bisa dihapus.");
    await db.delete(documentTypes).where(eq(documentTypes.id, z.uuid().parse(id)));
    revalidatePath("/");
  });
}

export async function updateHistory(id: string, input: unknown) {
  return run(async () => {
    await requireUser();
    const historyId = z.uuid().parse(id);
    const v = statusInput.parse(input);
    await db.transaction(async (tx) => {
      const [row] = await tx
        .update(documentStatusHistory)
        .set({ status: v.status, holderId: v.holderId, notes: v.notes, changedAt: new Date(v.changedAt) })
        .where(eq(documentStatusHistory.id, historyId))
        .returning({ documentId: documentStatusHistory.documentId });
      if (!row) throw new AuthError("Riwayat tidak ditemukan.");
      await syncCurrent(tx, row.documentId);
    });
    revalidatePath("/");
  });
}

export async function deleteHistory(id: string) {
  return run(async () => {
    await requireAdmin();
    const historyId = z.uuid().parse(id);
    await db.transaction(async (tx) => {
      const [row] = await tx.select().from(documentStatusHistory).where(eq(documentStatusHistory.id, historyId));
      if (!row) throw new AuthError("Riwayat tidak ditemukan.");
      const all = await tx.select({ id: documentStatusHistory.id }).from(documentStatusHistory)
        .where(eq(documentStatusHistory.documentId, row.documentId));
      if (all.length === 1) throw new AuthError("Riwayat terakhir tidak bisa dihapus. Edit saja, atau hapus dokumennya.");
      await tx.delete(documentStatusHistory).where(eq(documentStatusHistory.id, historyId));
      await syncCurrent(tx, row.documentId);
    });
    revalidatePath("/");
  });
}

export async function updatePerson(id: string, input: unknown) {
  return run(async () => {
    await requireUser();
    const v = personInput.parse(input);
    await db.update(people).set({ ...v, updatedAt: new Date() }).where(eq(people.id, z.uuid().parse(id)));
    revalidatePath("/", "layout");
  });
}

export async function updateDocType(id: string, input: unknown) {
  return run(async () => {
    await requireUser();
    const v = docTypeInput.parse(input);
    await db.update(documentTypes).set(v).where(eq(documentTypes.id, z.uuid().parse(id)));
    revalidatePath("/", "layout");
  });
}
