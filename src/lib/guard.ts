import "server-only";
import { APIError } from "better-auth/api";
import { z } from "zod";
import { getSession } from "@/lib/session";
import type { Result } from "@/lib/types";

/* Otorisasi server-side (pengganti RLS Supabase) */

export class AuthError extends Error {}

export async function requireUser() {
  const s = await getSession();
  if (!s) throw new AuthError("Sesi berakhir, silakan login ulang.");
  if (s.user.banned) throw new AuthError("Akun dinonaktifkan.");
  return s.user;
}

export async function requireAdmin() {
  const u = await requireUser();
  if (u.role !== "admin")
    throw new AuthError("Hanya admin yang boleh melakukan ini.");
  return u;
}

export async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof z.ZodError)
      return { ok: false, error: e.issues[0]?.message ?? "Input tidak valid" };
    if (e instanceof AuthError) return { ok: false, error: e.message };
    if (e instanceof APIError)
      return { ok: false, error: e.body?.message ?? e.message };
    const msg = e instanceof Error ? e.message : String(e);
    // Pelanggaran FK (mis. hapus jenis dokumen yang masih dipakai)
    if (/foreign key|violates/i.test(msg))
      return { ok: false, error: "Data masih dipakai oleh data lain." };
    console.error(e);
    return { ok: false, error: "Terjadi kesalahan pada server." };
  }
}
