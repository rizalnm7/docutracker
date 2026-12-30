import { asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { materialDeliveries, materialOrders, materialPhotos } from "@/db/material-schema";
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
  const photoRows = await db.select({ id: materialPhotos.deliveryId, updatedAt: materialPhotos.updatedAt }).from(materialPhotos)
    .innerJoin(materialDeliveries, eq(materialPhotos.deliveryId, materialDeliveries.id))
    .where(eq(materialDeliveries.orderId, id));
  const photos = Object.fromEntries(photoRows.map((p) => [p.id, p.updatedAt.getTime()]));
  return <OrderDetail user={{ name: user.name, role: user.role ?? "user" }} order={order} list={deliveries} photos={photos} />;
}
