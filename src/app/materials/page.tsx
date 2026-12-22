import { asc, desc } from "drizzle-orm";
import { db } from "@/db";
import { materialDeliveries, materialOrders } from "@/db/material-schema";
import { requireSession } from "@/lib/session";
import { MaterialTracker } from "./material-tracker";

export const metadata = { title: "Material Tracker — DocTracker" };

export default async function MaterialsPage() {
  const { user } = await requireSession();
  const [orders, deliveries] = await Promise.all([
    db.select().from(materialOrders).orderBy(desc(materialOrders.poDate)),
    db.select().from(materialDeliveries).orderBy(asc(materialDeliveries.sjDate), asc(materialDeliveries.sjNumber)),
  ]);
  return (
    <MaterialTracker user={{ name: user.name, role: user.role ?? "user" }} orders={orders} deliveries={deliveries} />
  );
}
