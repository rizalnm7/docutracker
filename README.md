# DocTracker (Next.js)

Pelacak dokumen internal. Stack: Next.js (App Router) · Neon Postgres · Drizzle ORM · Better Auth · Tailwind 4.

## Setup lokal

```bash
npm install
cp .env.example .env   # isi DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL
npm run dev
```

## Database

```bash
npx drizzle-kit migrate   # terapkan schema ke Neon
```

Seed data lama (opsional, sekali jalan):
`ADMIN_PASSWORD=... npx tsx scripts/seed.ts`

## Akun

Pendaftaran publik dimatikan (`disableSignUp`). Admin dibuat lewat seed;
user tambahan dibuat oleh admin (plugin `admin` Better Auth).

## Deploy (Vercel)

Set env `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (= URL produksi).
Region function diset ke `sin1` (`vercel.json`) agar dekat dengan Neon ap-southeast-1.

## Manajemen user & lupa password

- Admin membuka **Kelola user** (sidebar) → tambah user, ubah role, nonaktifkan/aktifkan, reset password, hapus.
  Dokumen yang pernah dibuat user yang dihapus tetap ada (kolom `created_by` jadi kosong).
- Tidak ada pendaftaran publik; semua akun dibuat oleh admin.
- **Lupa password** (halaman `/forgot-password`):
  - Tanpa `RESEND_API_KEY`: halaman menyuruh user menghubungi admin, lalu admin reset lewat **Kelola user**.
  - Dengan `RESEND_API_KEY` (gratis di resend.com): user menerima email berisi tautan reset (berlaku 1 jam).
    Catatan: tanpa verifikasi domain, Resend hanya mengizinkan kirim ke email pemilik akun Resend itu sendiri.
    Untuk mengirim ke user lain, verifikasi domain Anda di Resend lalu isi `EMAIL_FROM`.
