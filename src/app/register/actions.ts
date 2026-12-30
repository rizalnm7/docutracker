"use server";

import { z } from "zod";
import { auth } from "@/lib/auth";

const input = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(100),
  email: z.email("Email tidak valid"),
  password: z.string().min(8, "Password minimal 8 karakter").max(128),
  code: z.string(),
});

// Pendaftaran hanya terbuka bagi yang punya kode undangan (env SIGNUP_CODE).
export async function register(data: unknown): Promise<string> {
  const parsed = input.safeParse(data);
  if (!parsed.success) return parsed.error.issues[0].message;
  const { code, ...body } = parsed.data;
  const secret = process.env.SIGNUP_CODE;
  if (!secret) return "Pendaftaran belum dibuka. Hubungi admin.";
  if (code !== secret) {
    await new Promise((r) => setTimeout(r, 1500)); // perlambat tebak-tebakan
    return "Kode undangan salah.";
  }
  try {
    await auth.api.createUser({ body: { ...body, role: "user" } });
    return "";
  } catch {
    return "Gagal mendaftar. Email mungkin sudah terdaftar.";
  }
}
