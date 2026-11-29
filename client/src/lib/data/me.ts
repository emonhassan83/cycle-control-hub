import "server-only";
import { apiPage } from "@/lib/api/client";
import { toNotification } from "@/lib/api/mappers";
import type { NotificationItem } from "@/types";

/** Latest notifications for the portal header bell (any signed-in user). */
export async function getMyNotifications(limit = 10): Promise<NotificationItem[]> {
  try {
    const page = await apiPage<Record<string, unknown>>("/me/notifications", { query: { limit } });
    return page.data.map(toNotification);
  } catch {
    return []; // the bell must never break a page
  }
}
