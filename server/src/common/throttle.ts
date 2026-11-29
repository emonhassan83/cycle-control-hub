import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AsyncLocalStorage } from 'node:async_hooks';
import { timingSafeEqual } from 'node:crypto';

/**
 * The real client's IP. The Next.js server calls the API on behalf of every browser, so its own
 * IP would stand in for all users. When a request carries the shared gateway secret
 * (`X-Gateway-Secret` = GATEWAY_SECRET), the browser's IP from `X-Client-IP` is used instead.
 * Without a valid secret the header is ignored, so clients cannot spoof it.
 */
export function clientIp(req: { headers?: Record<string, unknown>; ip?: string }): string | undefined {
  const secret = process.env.GATEWAY_SECRET;
  const given = req.headers?.['x-gateway-secret'];
  const forwarded = req.headers?.['x-client-ip'];
  if (secret && typeof given === 'string' && typeof forwarded === 'string' && forwarded && safeEqual(given, secret)) {
    return forwarded.slice(0, 64);
  }
  return req.ip;
}

/** Per-request context (client IP) for code that has no access to the request, e.g. auditing. */
export const requestContext = new AsyncLocalStorage<{ ip?: string }>();

export function requestContextMiddleware(req: { headers?: Record<string, unknown>; ip?: string }, _res: unknown, next: () => void) {
  requestContext.run({ ip: clientIp(req) }, next);
}

/** Rate limits per real client (see `clientIp`). */
@Injectable()
export class ClientThrottlerGuard extends ThrottlerGuard {
  protected override async getTracker(req: Record<string, any>): Promise<string> {
    const ip = clientIp(req);
    return ip && ip !== req.ip ? `client:${ip}` : (req.ip ?? 'unknown');
  }
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
