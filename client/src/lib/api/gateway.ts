/**
 * Headers that let the API rate-limit per browser instead of per Next.js server: the browser's IP
 * plus the shared GATEWAY_SECRET (the API ignores the IP without it). Every server-side call to the
 * API must send them — auth calls included, or all visitors share one login rate limit.
 */
export function gatewayHeadersFrom(h: Pick<Headers, "get">): Record<string, string> {
  const secret = process.env.GATEWAY_SECRET;
  if (!secret) return {};
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "";
  return ip ? { "X-Gateway-Secret": secret, "X-Client-IP": ip } : {};
}
