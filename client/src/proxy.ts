import { NextResponse, type NextRequest } from "next/server";
import { gatewayHeadersFrom } from "@/lib/api/gateway";
import { ACCESS_COOKIE, ACCESS_MAX_AGE, REFRESH_COOKIE, cookieBase, readRefreshCookie } from "@/lib/auth/tokens";

const API_BASE_URL = (process.env.API_BASE_URL ?? "http://localhost:5000/api/v1").replace(/\/$/, "");

/**
 * Silent session refresh. When the short-lived access cookie has expired but a refresh cookie
 * exists, exchange it with the API before the page renders, then pass the new access token both
 * to this request (so Server Components see it) and back to the browser.
 * Authorization is not decided here — the API enforces it on every call.
 */
export async function proxy(request: NextRequest) {
  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  if (access || !refresh) return NextResponse.next();

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { Cookie: `${REFRESH_COOKIE}=${encodeURIComponent(refresh)}`, Accept: "application/json", ...gatewayHeadersFrom(request.headers) },
      cache: "no-store",
    });
  } catch {
    return NextResponse.next(); // API unreachable: render as signed out, keep the refresh cookie for later
  }

  if (!res.ok) {
    // Refresh token expired, revoked or reused: sign out locally.
    const out = NextResponse.next();
    out.cookies.delete(REFRESH_COOKIE);
    return out;
  }

  const json = (await res.json().catch(() => null)) as { data?: { accessToken?: string } } | null;
  const token = json?.data?.accessToken;
  if (!token) return NextResponse.next();
  const rotated = readRefreshCookie(res);

  request.cookies.set(ACCESS_COOKIE, token);
  if (rotated) request.cookies.set(REFRESH_COOKIE, rotated.value);
  const out = NextResponse.next({ request: { headers: request.headers } });
  out.cookies.set(ACCESS_COOKIE, token, { ...cookieBase, maxAge: ACCESS_MAX_AGE });
  if (rotated) out.cookies.set(REFRESH_COOKIE, rotated.value, { ...cookieBase, expires: rotated.expires });
  return out;
}

export const config = {
  // Pages and server actions only — not static assets or image optimisation.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml|.*\\.(?:png|jpg|jpeg|svg|webp|avif|ico|woff2?)$).*)"],
};
