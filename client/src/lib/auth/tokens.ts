/**
 * Session cookies set by the Next.js server (first-party, httpOnly). They hold the API's
 * access token and rotating refresh token; browser JavaScript can never read them.
 * Shared by server actions (login/logout) and proxy.ts (silent refresh).
 */
export const ACCESS_COOKIE = "ch_at";
export const REFRESH_COOKIE = "ch_rt";

/** Refresh slightly before the API's 15-minute access token actually expires. */
export const ACCESS_MAX_AGE = 14 * 60;

export const cookieBase = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

/** Reads the refresh token and its expiry from the API's `Set-Cookie` header. */
export function readRefreshCookie(res: Response): { value: string; expires?: Date } | null {
  const all = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [res.headers.get("set-cookie") ?? ""];
  for (const raw of all) {
    const match = /^ch_rt=([^;]*)/.exec(raw.trim());
    if (!match || !match[1]) continue;
    const exp = /expires=([^;]+)/i.exec(raw)?.[1];
    return { value: decodeURIComponent(match[1]), expires: exp ? new Date(exp) : undefined };
  }
  return null;
}
