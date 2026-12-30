import { db } from "@/db";
import { materialDeliveries, materialOrders } from "@/db/material-schema";
import { orderProgress } from "@/lib/material-calc";
import { requireSession } from "@/lib/session";
import { OrderList } from "./order-list";

export const metadata = { title: "Material Tracker — DocTracker" };

export default async function MaterialsPage() {
  const { user } = await requireSession();
  const [orders, deliveries] = await Promise.all([
    db.select().from(materialOrders),
    db.select().from(materialDeliveries),
  ]);
  const rows = orders.map((o) => ({
    id: o.id, poNumber: o.poNumber, supplier: o.supplier, project: o.project, poDate: o.poDate,
    progress: orderProgress(o, deliveries.filter((d) => d.orderId === o.id)),
  }));
  return <OrderList user={{ name: user.name, role: user.role ?? "user" }} rows={rows} />;
}
