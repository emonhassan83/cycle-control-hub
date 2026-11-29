import "server-only";
import { cookies, headers } from "next/headers";
import { ACCESS_COOKIE } from "@/lib/auth/tokens";

/**
 * Server-side gateway to the CycleHub API. The browser never talks to the API directly:
 * Server Components, Server Actions and Route Handlers call it here with the signed-in
 * user's access token (from a first-party httpOnly cookie). Responses are unwrapped from
 * the API envelope `{ success, data, meta? }`; failures throw ApiError.
 */

export const API_BASE_URL = (process.env.API_BASE_URL ?? "http://localhost:5000/api/v1").replace(/\/$/, "");

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Page<T> {
  data: T[];
  meta: PageMeta;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly errors: { path: string; message: string }[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

export interface ApiOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Query;
  /** Send the signed-in user's token (default true). Public catalog reads pass false. */
  auth?: boolean;
  /** Seconds to cache a public GET (Next data cache). Authenticated calls are never cached. */
  revalidate?: number;
  /** Explicit token (used right after login, before the cookie is readable). */
  token?: string;
  headers?: Record<string, string>;
}

const toQuery = (q?: Query) => {
  if (!q) return "";
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

/** Headers that let the API rate-limit per browser instead of per Next.js server. */
async function gatewayHeaders(): Promise<Record<string, string>> {
  const secret = process.env.GATEWAY_SECRET;
  if (!secret) return {};
  try {
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "";
    return ip ? { "X-Gateway-Secret": secret, "X-Client-IP": ip } : {};
  } catch {
    return {}; // outside a request (build time)
  }
}

async function request(path: string, opts: ApiOptions) {
  const { method = "GET", body, query, auth = true, revalidate } = opts;
  const h: Record<string, string> = { Accept: "application/json", ...(await gatewayHeaders()), ...opts.headers };
  if (body !== undefined) h["Content-Type"] = "application/json";

  let token = opts.token;
  if (!token && auth) {
    try {
      token = (await cookies()).get(ACCESS_COOKIE)?.value;
    } catch {
      token = undefined;
    }
  }
  if (token) h.Authorization = `Bearer ${token}`;

  const cacheable = method === "GET" && !token && revalidate !== undefined;
  const res = await fetch(`${API_BASE_URL}${path}${toQuery(query)}`, {
    method,
    headers: h,
    body: body === undefined ? undefined : JSON.stringify(body),
    ...(cacheable ? { next: { revalidate } } : { cache: "no-store" as const }),
  });

  let json: { success?: boolean; data?: unknown; meta?: PageMeta; message?: string; errors?: { path: string; message: string }[] } | null = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  if (!res.ok || !json?.success) {
    throw new ApiError(res.status, json?.message ?? `Request failed (${res.status})`, json?.errors ?? []);
  }
  return json;
}

/** Calls the API and returns `data`. */
export async function api<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  return (await request(path, opts)).data as T;
}

/** Calls a paginated endpoint and returns `{ data, meta }`. */
export async function apiPage<T>(path: string, opts: ApiOptions = {}): Promise<Page<T>> {
  const json = await request(path, opts);
  const data = (json.data as T[]) ?? [];
  return { data, meta: json.meta ?? { page: 1, limit: data.length, total: data.length, totalPages: 1 } };
}

/** Like `api`, but a 404 becomes `null` (detail pages render notFound()). */
export async function apiOrNull<T>(path: string, opts: ApiOptions = {}): Promise<T | null> {
  try {
    return await api<T>(path, opts);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

/** Fetches every page of a paginated list (for small admin/org tables). Stops at `max` rows. */
export async function apiAll<T>(path: string, opts: ApiOptions = {}, max = 500): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; rows.length < max; page++) {
    const res = await apiPage<T>(path, { ...opts, query: { ...opts.query, page, limit: 100 } });
    rows.push(...res.data);
    if (page >= res.meta.totalPages || res.data.length === 0) break;
  }
  return rows.slice(0, max);
}
