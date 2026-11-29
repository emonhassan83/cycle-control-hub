"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { API_BASE_URL, ApiError, api, gatewayHeaders } from "@/lib/api/client";
import { ACCESS_COOKIE, ACCESS_MAX_AGE, REFRESH_COOKIE, cookieBase, readRefreshCookie } from "@/lib/auth/tokens";
import { roleHome } from "@/lib/session";
import type { Role } from "@/types";

/** Result shape for `useActionState` forms. */
export interface FormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  ok?: boolean;
  message?: string;
}

/** Only same-site relative paths are allowed as post-login destinations. */
function safeNext(next: string | null | undefined, role: Role) {
  const home = roleHome[role];
  if (!next || !next.startsWith("/") || next.startsWith("//")) return home;
  // Customers may continue anywhere public (e.g. back to checkout); portal users only into their own portal.
  const portalPrefixes = Object.values(roleHome);
  const intoOtherPortal = portalPrefixes.some((p) => next.startsWith(p) && p !== home);
  return intoOtherPortal ? home : next;
}

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

function toFormState(e: unknown): FormState {
  if (e instanceof ApiError) {
    if (e.status === 429) return { error: "Too many attempts. Please wait a minute and try again." };
    const fieldErrors = Object.fromEntries(e.errors.map((x) => [x.path, x.message]));
    return { error: e.message, fieldErrors: e.errors.length ? fieldErrors : undefined };
  }
  return { error: "Something went wrong. Please try again." };
}

/** Calls an auth endpoint directly so the API's refresh-token cookie can be captured. */
async function authCall(path: string, body: unknown) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", ...(await gatewayHeaders()) },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) throw new ApiError(res.status, json?.message ?? "Request failed", json?.errors ?? []);
  return { data: json.data as { accessToken: string; user: { role: Role } }, refresh: readRefreshCookie(res) };
}

async function storeSession(accessToken: string, refresh: { value: string; expires?: Date } | null) {
  const jar = await cookies();
  jar.set(ACCESS_COOKIE, accessToken, { ...cookieBase, maxAge: ACCESS_MAX_AGE });
  if (refresh) jar.set(REFRESH_COOKIE, refresh.value, { ...cookieBase, expires: refresh.expires });
}

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  let role: Role;
  try {
    const { data, refresh } = await authCall("/auth/login", { email: str(fd, "email"), password: String(fd.get("password") ?? "") });
    await storeSession(data.accessToken, refresh);
    role = data.user.role;
  } catch (e) {
    return toFormState(e);
  }
  redirect(safeNext(str(fd, "next"), role));
}

export async function register(_prev: FormState, fd: FormData): Promise<FormState> {
  const name = [str(fd, "firstName"), str(fd, "lastName")].filter(Boolean).join(" ");
  try {
    const { data, refresh } = await authCall("/auth/register", { name, email: str(fd, "email"), password: String(fd.get("password") ?? "") });
    await storeSession(data.accessToken, refresh);
  } catch (e) {
    return toFormState(e);
  }
  redirect(safeNext(str(fd, "next"), "customer"));
}

export async function signOut() {
  const jar = await cookies();
  const refresh = jar.get(REFRESH_COOKIE)?.value;
  if (refresh) {
    // Revoke the refresh-token family server-side; sign out locally even if the API is unreachable.
    await fetch(`${API_BASE_URL}/auth/logout`, { method: "POST", headers: { Cookie: `${REFRESH_COOKIE}=${encodeURIComponent(refresh)}`, ...(await gatewayHeaders()) }, cache: "no-store" }).catch(() => null);
  }
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
  redirect("/login");
}

export async function forgotPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  try {
    const res = await api<{ message: string }>("/auth/forgot-password", { method: "POST", auth: false, body: { email: str(fd, "email") } });
    return { ok: true, message: res.message };
  } catch (e) {
    return toFormState(e);
  }
}

export async function resetPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const password = String(fd.get("password") ?? "");
  if (password !== String(fd.get("confirm") ?? "")) return { fieldErrors: { confirm: "Passwords don't match" } };
  try {
    await api("/auth/reset-password", { method: "POST", auth: false, body: { token: str(fd, "token"), password } });
  } catch (e) {
    return toFormState(e);
  }
  redirect("/login?reset=1");
}

export async function verifyEmail(token: string): Promise<boolean> {
  try {
    await api("/auth/verify-email", { method: "POST", auth: false, body: { token } });
    return true;
  } catch {
    return false;
  }
}
