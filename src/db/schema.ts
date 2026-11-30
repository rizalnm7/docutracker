import { relations, sql } from "drizzle-orm";
import {
  date,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

export * from "./auth-schema";

export { STATUSES, type Status } from "../lib/constants";

const tsz = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "date" });

export const people = pgTable("people", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  position: text("position"),
  division: text("division"),
  phone: text("phone"),
  notes: text("notes"),
  createdBy: text("created_by").references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: tsz("created_at").notNull().defaultNow(),
  updatedAt: tsz("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const documentTypes = pgTable("document_types", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  createdBy: text("created_by").references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: tsz("created_at").notNull().defaultNow(),
});

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    documentTypeId: uuid("document_type_id")
      .notNull()
      .references(() => documentTypes.id),
    title: text("title").notNull(),
    docNumber: text("doc_number"),
    area: text("area"),
    currentStatus: text("current_status").notNull().default("submit"),
    currentHolderId: uuid("current_holder_id").references(() => people.id, {
      onDelete: "set null",
    }),
    submitDate: date("submit_date", { mode: "string" }),
    submittedBy: uuid("submitted_by").references(() => people.id, {
      onDelete: "set null",
    }),
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: tsz("created_at").notNull().defaultNow(),
    updatedAt: tsz("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("documents_status_idx").on(t.currentStatus),
    index("documents_updated_idx").on(t.updatedAt),
    index("documents_type_idx").on(t.documentTypeId),
  ],
);

export const documentStatusHistory = pgTable(
  "document_status_history",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    holderId: uuid("holder_id").references(() => people.id, {
      onDelete: "set null",
    }),
    notes: text("notes"),
    changedBy: text("changed_by").references(() => user.id, {
      onDelete: "set null",
    }),
    changedAt: tsz("changed_at").notNull().defaultNow(),
  },
  (t) => [index("history_doc_idx").on(t.documentId, t.changedAt)],
);

export const documentsRelations = relations(documents, ({ one, many }) => ({
  type: one(documentTypes, {
    fields: [documents.documentTypeId],
    references: [documentTypes.id],
  }),
  holder: one(people, {
    fields: [documents.currentHolderId],
    references: [people.id],
    relationName: "documents_holder",
  }),
  submitter: one(people, {
    fields: [documents.submittedBy],
    references: [people.id],
    relationName: "documents_submitter",
  }),
  history: many(documentStatusHistory),
}));

export const historyRelations = relations(
  documentStatusHistory,
  ({ one }) => ({
    document: one(documents, {
      fields: [documentStatusHistory.documentId],
      references: [documents.id],
    }),
    holder: one(people, {
      fields: [documentStatusHistory.holderId],
      references: [people.id],
    }),
    author: one(user, {
      fields: [documentStatusHistory.changedBy],
      references: [user.id],
    }),
  }),
);
