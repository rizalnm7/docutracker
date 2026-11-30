import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { db } from "@/db";
import { emailEnabled, sendResetEmail } from "@/lib/email";
import * as schema from "@/db/schema";

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    // Akun dibuat oleh admin (script / admin API), bukan sign-up publik.
    disableSignUp: true,
    minPasswordLength: 8,
    // Lupa password via email — aktif hanya bila RESEND_API_KEY diisi.
    resetPasswordTokenExpiresIn: 3600,
    revokeSessionsOnPasswordReset: true,
    ...(emailEnabled && {
      sendResetPassword: async ({ user, url }) => {
        await sendResetEmail(user.email, user.name, url);
      },
    }),
  },
  plugins: [
    admin({ defaultRole: "user", adminRoles: ["admin"] }),
    nextCookies(), // harus plugin terakhir
  ],
});
