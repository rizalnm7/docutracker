import { asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { materialDeliveries, materialOrders } from "@/db/material-schema";
import { requireSession } from "@/lib/session";
import { OrderDetail } from "../material-tracker";

export const metadata = { title: "Detail PO — DocTracker" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireSession();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) redirect("/materials");
  const [[order], deliveries] = await Promise.all([
    db.select().from(materialOrders).where(eq(materialOrders.id, id)),
    db.select().from(materialDeliveries).where(eq(materialDeliveries.orderId, id))
      .orderBy(asc(materialDeliveries.sjDate), asc(materialDeliveries.sjNumber)),
  ]);
  if (!order) redirect("/materials");
  return <OrderDetail user={{ name: user.name, role: user.role ?? "user" }} order={order} list={deliveries} />;
}
