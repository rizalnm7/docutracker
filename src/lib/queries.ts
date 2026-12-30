import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  documentStatusHistory,
  documentTypes,
  documents,
  people,
  user,
} from "@/db/schema";
import type { DocRow, DocType, HistoryRow, Person } from "./types";

export async function listDocuments(): Promise<DocRow[]> {
  const holder = alias(people, "holder");
  const submitter = alias(people, "submitter");

  const rows = await db
    .select({
      d: documents,
      typeName: documentTypes.name,
      holder: {
        id: holder.id,
        name: holder.name,
        position: holder.position,
        division: holder.division,
      },
      submitter: {
        id: submitter.id,
        name: submitter.name,
        position: submitter.position,
      },
    })
    .from(documents)
    .innerJoin(documentTypes, eq(documents.documentTypeId, documentTypes.id))
    .leftJoin(holder, eq(documents.currentHolderId, holder.id))
    .leftJoin(submitter, eq(documents.submittedBy, submitter.id))
    .orderBy(desc(documents.updatedAt));

  return rows.map(({ d, typeName, holder, submitter }) => ({
    id: d.id,
    documentTypeId: d.documentTypeId,
    typeName,
    title: d.title,
    docNumber: d.docNumber,
    area: d.area,
    currentStatus: d.currentStatus,
    currentHolderId: d.currentHolderId,
    holder: holder?.id ? holder : null,
    submittedBy: d.submittedBy,
    submitter: submitter?.id ? submitter : null,
    submitDate: d.submitDate,
    updatedAt: d.updatedAt.toISOString(),
  }));
}

export async function listDocTypes(): Promise<DocType[]> {
  return db
    .select({
      id: documentTypes.id,
      name: documentTypes.name,
      description: documentTypes.description,
    })
    .from(documentTypes)
    .orderBy(asc(documentTypes.name));
}

export async function listPeople(): Promise<Person[]> {
  return db
    .select({
      id: people.id,
      name: people.name,
      position: people.position,
      division: people.division,
      phone: people.phone,
    })
    .from(people)
    .orderBy(asc(people.name));
}

export async function listHistory(documentId: string): Promise<HistoryRow[]> {
  const rows = await db
    .select({
      id: documentStatusHistory.id,
      status: documentStatusHistory.status,
      changedAt: documentStatusHistory.changedAt,
      notes: documentStatusHistory.notes,
      holderId: documentStatusHistory.holderId,
      holderName: people.name,
      holderPosition: people.position,
      authorName: user.name,
    })
    .from(documentStatusHistory)
    .leftJoin(people, eq(documentStatusHistory.holderId, people.id))
    .leftJoin(user, eq(documentStatusHistory.changedBy, user.id))
    .where(eq(documentStatusHistory.documentId, documentId))
    .orderBy(asc(documentStatusHistory.changedAt));

  return rows.map((r) => ({ ...r, changedAt: r.changedAt.toISOString() }));
}
