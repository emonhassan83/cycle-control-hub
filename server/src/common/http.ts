import {
  ArgumentsHost,
  BadRequestException,
  CallHandler,
  Catch,
  ExceptionFilter,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NestInterceptor,
  PipeTransform,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { isValidObjectId, Types, Error as MongooseError } from 'mongoose';
import { map, type Observable } from 'rxjs';

/* ------------------------------------------------------------ Envelope */

/** Return from a handler to send `meta` (pagination) alongside `data`. */
export class Paginated<T> {
  constructor(
    public readonly data: T[],
    public readonly meta: { page: number; limit: number; total: number; totalPages: number },
  ) {}
}

const HIDDEN_KEYS = new Set(['passwordHash', 'tokenHash', '__v']);

/**
 * Normalizes documents for the wire: `_id` → `id`, ObjectIds → strings, Maps → objects,
 * secrets dropped. Services can therefore return lean documents directly.
 */
export function serialize(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (value instanceof Types.ObjectId) return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(serialize);
  if (value instanceof Map) return serialize(Object.fromEntries(value));
  if (typeof value === 'object') {
    const obj = typeof (value as { toObject?: unknown }).toObject === 'function' ? (value as { toObject: () => object }).toObject() : value;
    if (Buffer.isBuffer(obj)) return obj;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (HIDDEN_KEYS.has(k)) continue;
      out[k === '_id' ? 'id' : k] = serialize(v);
    }
    return out;
  }
  return value;
}

/** `{ success: true, data, meta? }` for every non-streamed response. */
@Injectable()
export class EnvelopeInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((result) => {
        if (result instanceof Paginated) return { success: true, data: serialize(result.data), meta: result.meta };
        return { success: true, data: serialize(result ?? null) };
      }),
    );
  }
}

/* -------------------------------------------------------------- Errors */

interface ErrorBody {
  success: false;
  statusCode: number;
  message: string;
  errors?: { path: string; message: string }[];
}

/** `{ success: false, statusCode, message, errors? }`. Ports the legacy error mapping. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const req = host.switchToHttp().getRequest<Request>();
    const body = this.toBody(exception);
    if (body.statusCode >= 500 && process.env.DEBUG_ERRORS) console.error(exception);
    if (body.statusCode >= 500) {
      this.logger.error(`${req.method} ${req.originalUrl}`, exception instanceof Error ? exception.stack : String(exception));
    }
    res.status(body.statusCode).json(body);
  }

  private toBody(e: unknown): ErrorBody {
    if (e instanceof HttpException) {
      const status = e.getStatus();
      const r = e.getResponse();
      if (typeof r === 'object' && r && Array.isArray((r as { message?: unknown }).message)) {
        const messages = (r as { message: string[] }).message;
        return {
          success: false,
          statusCode: status,
          message: 'Validation failed',
          errors: messages.map((m) => ({ path: m.split(' ')[0] ?? '', message: m })),
        };
      }
      const message = typeof r === 'string' ? r : ((r as { message?: string }).message ?? e.message);
      return { success: false, statusCode: status, message };
    }
    if (e instanceof MongooseError.ValidationError) {
      return {
        success: false,
        statusCode: 400,
        message: 'Validation failed',
        errors: Object.values(e.errors).map((err) => ({ path: err.path, message: err.message })),
      };
    }
    if (e instanceof MongooseError.CastError) {
      return { success: false, statusCode: 400, message: `Invalid ${e.path}` };
    }
    if (typeof e === 'object' && e && (e as { code?: number }).code === 11000) {
      const keys = Object.keys((e as { keyValue?: object }).keyValue ?? {});
      return { success: false, statusCode: 409, message: `Duplicate value for ${keys.join(', ') || 'a unique field'}` };
    }
    return { success: false, statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Internal server error' };
  }
}

/* --------------------------------------------------------------- Pipes */

/** Validates a route param as an ObjectId: malformed ids get a clean 400 instead of a cast error. */
@Injectable()
export class ObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string) {
    if (!isValidObjectId(value) || !/^[a-f\d]{24}$/i.test(value)) throw new BadRequestException('Invalid id');
    return value;
  }
}

export const oid = (id: string | Types.ObjectId) => (typeof id === 'string' ? new Types.ObjectId(id) : id);
