import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { materialPhotos } from "@/db/material-schema";
import { getSession } from "@/lib/session";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getSession())) return new Response("Unauthorized", { status: 401 });
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response("Not found", { status: 404 });
  const [photo] = await db.select().from(materialPhotos).where(eq(materialPhotos.deliveryId, id.data));
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(photo.data), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" },
  });
}
