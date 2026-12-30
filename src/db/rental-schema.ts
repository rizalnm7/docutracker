import { boolean, customType, date, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const rentalProjects = pgTable("rental_projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  spkNumber: text("spk_number").notNull(),
  name: text("name").notNull(),
  work: text("work").notNull(),
  location: text("location").notNull(),
  supervisor: text("supervisor").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Satu baris = satu unit alat pada satu tanggal. Jam disimpan sebagai "HH:MM". */
export const rentalEntries = pgTable("rental_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => rentalProjects.id, { onDelete: "cascade" }),
  workDate: date("work_date").notNull(),
  equipment: text("equipment").notNull(),
  plate: text("plate").notNull().default(""),
  contractor: text("contractor").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  breakStart: text("break_start").notNull().default(""),
  breakEnd: text("break_end").notNull().default(""),
  halfDay: boolean("half_day").notNull().default(false),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("rental_entries_project_idx").on(t.projectId, t.workDate)]);

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

/** Foto surat jalan (sudah dikompres di perangkat). */
export const rentalPhotos = pgTable("rental_photos", {
  entryId: uuid("entry_id").primaryKey().references(() => rentalEntries.id, { onDelete: "cascade" }),
  data: bytea("data").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
