import { customType, date, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { MaterialItem, DeliveryLines } from "@/lib/material-types";

export const materialOrders = pgTable("material_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  supplier: text("supplier").notNull(),
  project: text("project").notNull(),
  poNumber: text("po_number").notNull(),
  poDate: date("po_date").notNull(),
  items: jsonb("items").$type<MaterialItem[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const materialDeliveries = pgTable("material_deliveries", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => materialOrders.id, { onDelete: "cascade" }),
  sjNumber: text("sj_number").notNull(),
  sjDate: date("sj_date").notNull(),
  lines: jsonb("lines").$type<DeliveryLines>().notNull(),
});

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

/** Foto surat jalan (sudah dikompres di perangkat). Tabel terpisah agar query rekap tetap ringan. */
export const materialPhotos = pgTable("material_photos", {
  deliveryId: uuid("delivery_id").primaryKey().references(() => materialDeliveries.id, { onDelete: "cascade" }),
  data: bytea("data").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
