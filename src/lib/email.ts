import "server-only";

/** Email aktif hanya bila RESEND_API_KEY diisi. */
export const emailEnabled = Boolean(process.env.RESEND_API_KEY);

const FROM = process.env.EMAIL_FROM ?? "DocTracker <onboarding@resend.dev>";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function sendResetEmail(to: string, name: string, url: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM,
      to,
      subject: "Reset password DocTracker",
      html: `<p>Halo ${esc(name)},</p>
<p>Kami menerima permintaan reset password untuk akun DocTracker Anda.</p>
<p><a href="${esc(url)}">Klik di sini untuk membuat password baru</a> (berlaku 1 jam).</p>
<p>Jika Anda tidak meminta ini, abaikan email ini.</p>`,
    }),
  });
  if (!res.ok) console.error("Resend gagal:", res.status, await res.text());
}
