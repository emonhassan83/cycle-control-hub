import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import type { Model, QueryFilter as FilterQuery, SortOrder, Types } from 'mongoose';
import { Paginated } from './http.js';

export class PaginationQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  /** Field name, prefix with `-` for descending (e.g. `-createdAt`). Checked against an allow-list. */
  @ApiPropertyOptional({ example: '-createdAt' })
  @IsOptional()
  @IsString()
  @Matches(/^-?[A-Za-z.]+$/)
  sort?: string;

  @ApiPropertyOptional({ description: 'Free-text search' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

/** Escape user input for use inside a RegExp. */
export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A lean document as returned by queries (always has `_id`). */
export type Lean<T> = T & { _id: Types.ObjectId };

export interface PaginateOptions {
  /** Sortable fields; anything else falls back to `defaultSort`. */
  sortable?: string[];
  defaultSort?: Record<string, SortOrder>;
  /** Fields matched case-insensitively by `q`. */
  searchFields?: string[];
  select?: string;
  populate?: Parameters<Model<unknown>['populate']>[0];
}

/** Ports the legacy QueryBuilder: search, allow-listed sort, page/limit, total count. */
export async function paginate<T>(
  model: Model<T>,
  filter: FilterQuery<T>,
  query: PaginationQueryDto,
  opts: PaginateOptions = {},
): Promise<Paginated<Lean<T>>> {
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const where: Record<string, unknown> = { ...filter };
  if (query.q && opts.searchFields?.length) {
    const rx = new RegExp(escapeRegex(query.q), 'i');
    where.$or = opts.searchFields.map((f) => ({ [f]: rx }));
  }
  let sort: Record<string, SortOrder> = opts.defaultSort ?? { createdAt: -1 };
  if (query.sort) {
    const field = query.sort.replace(/^-/, '');
    if (opts.sortable?.includes(field)) sort = { [field]: query.sort.startsWith('-') ? -1 : 1 };
  }
  // Query typing through generic helpers is impractical in Mongoose 9; the result type is restored below.
  let q: any = model
    .find(where as FilterQuery<T>)
    .sort(sort)
    .skip((page - 1) * limit)
    .limit(limit)
    .lean();
  if (opts.select) q = q.select(opts.select);
  if (opts.populate) q = q.populate(opts.populate as never);
  const [data, total] = await Promise.all([q.exec(), model.countDocuments(where as FilterQuery<T>)]);
  return new Paginated(data as Lean<T>[], { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });
}
