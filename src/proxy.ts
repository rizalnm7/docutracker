import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Cek optimistis (hanya keberadaan cookie). Validasi sesi sebenarnya
// dilakukan di server component / server action lewat getSession().
const PUBLIC = ["/login", "/register", "/forgot-password", "/reset-password"];

export function proxy(request: NextRequest) {
  const hasCookie = getSessionCookie(request);
  if (!hasCookie && !PUBLIC.includes(request.nextUrl.pathname)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
