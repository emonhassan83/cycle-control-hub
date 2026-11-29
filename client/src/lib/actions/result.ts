import "server-only";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";

/**
 * Uniform result for Server Actions called from client components:
 * `{ ok: true, data }` or `{ ok: false, error, fieldErrors? }`. Show `error` to the user
 * (it is the API's own message, e.g. "No motorcycles available for those dates").
 */
export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; status?: number; fieldErrors?: Record<string, string> };

export async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.status === 401) redirect("/login");
      if (e.status === 429) return { ok: false, status: 429, error: "Too many requests. Please wait a moment and try again." };
      const fieldErrors = e.errors.length ? Object.fromEntries(e.errors.map((x) => [x.path, x.message])) : undefined;
      return { ok: false, status: e.status, error: e.message, fieldErrors };
    }
    // Next.js redirect()/notFound() are thrown control flow — let them through.
    if (e && typeof e === "object" && "digest" in e) throw e;
    console.error(e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
