"use server";

import { and, asc, eq, ne } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { auth } from "@/lib/auth";
import { AuthError, requireAdmin, run } from "@/lib/guard";
import type { Result } from "@/lib/types";

export type UserRow = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "user";
  banned: boolean;
  createdAt: string;
};

const roleEnum = z.enum(["admin", "user"], { error: "Role tidak valid" });
const password = z.string().min(8, "Password minimal 8 karakter").max(128);

const createInput = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(100),
  email: z.email("Email tidak valid").transform((v) => v.toLowerCase()),
  password,
  role: roleEnum,
});

export async function listUsers(): Promise<Result<UserRow[]>> {
  return run(async () => {
    await requireAdmin();
    const rows = await db.select().from(user).orderBy(asc(user.createdAt));
    return rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role === "admin" ? ("admin" as const) : ("user" as const),
      banned: Boolean(u.banned),
      createdAt: u.createdAt.toISOString(),
    }));
  });
}

export async function createUser(input: unknown): Promise<Result> {
  return run(async () => {
    await requireAdmin();
    const body = createInput.parse(input);
    await auth.api.createUser({ body, headers: await headers() });
    revalidatePath("/users");
  });
}

/** Admin lain yang masih aktif — dipakai agar sistem tidak kehilangan admin. */
async function otherActiveAdmins(excludeId: string) {
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(
      and(ne(user.id, excludeId), eq(user.role, "admin"), eq(user.banned, false)),
    );
  return rows.length;
}

export async function setUserRole(id: string, role: unknown): Promise<Result> {
  return run(async () => {
    const me = await requireAdmin();
    const r = roleEnum.parse(role);
    if (id === me.id && r !== "admin" && (await otherActiveAdmins(id)) === 0)
      throw new AuthError("Tidak bisa menurunkan satu-satunya admin.");
    await auth.api.setRole({ body: { userId: id, role: r }, headers: await headers() });
    revalidatePath("/users");
  });
}

export async function setUserBanned(id: string, banned: boolean): Promise<Result> {
  return run(async () => {
    const me = await requireAdmin();
    const h = await headers();
    if (banned) {
      if (id === me.id)
        throw new AuthError("Anda tidak bisa menonaktifkan akun sendiri.");
      await auth.api.banUser({
        body: { userId: id, banReason: "Dinonaktifkan oleh admin" },
        headers: h,
      });
    } else {
      await auth.api.unbanUser({ body: { userId: id }, headers: h });
    }
    revalidatePath("/users");
  });
}

/** Reset password oleh admin — alternatif bila email tidak dipakai. */
export async function setUserPassword(id: string, newPassword: unknown): Promise<Result> {
  return run(async () => {
    await requireAdmin();
    const pw = password.parse(newPassword);
    await auth.api.setUserPassword({
      body: { userId: id, newPassword: pw },
      headers: await headers(),
    });
    // Paksa login ulang di semua perangkat.
    await auth.api.revokeUserSessions({ body: { userId: id }, headers: await headers() });
  });
}

export async function deleteUser(id: string): Promise<Result> {
  return run(async () => {
    const me = await requireAdmin();
    if (id === me.id)
      throw new AuthError("Anda tidak bisa menghapus akun sendiri.");
    // FK created_by / changed_by memakai ON DELETE SET NULL → data dokumen aman.
    await auth.api.removeUser({ body: { userId: id }, headers: await headers() });
    revalidatePath("/users");
  });
}
