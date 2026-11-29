import { NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import type { TenantContext } from './access.js';

/**
 * Tenant query helpers. Every query on organization-owned data must start from
 * `scope(tenant)` so it can never match another organization's documents.
 * Missing or out-of-scope records surface as 404 (no existence leak).
 */
export function scope(t: TenantContext, opts: { branchField?: string | false } = {}): Record<string, unknown> {
  const filter: Record<string, unknown> = { organizationId: new Types.ObjectId(t.organizationId) };
  const field = opts.branchField === undefined ? 'branchId' : opts.branchField;
  if (field && t.branchIds) filter[field] = { $in: t.branchIds.map((id) => new Types.ObjectId(id)) };
  return filter;
}

/** Throws 404 unless the branch is in the caller's scope. Call before writes that take a branchId. */
export function assertBranchInScope(t: TenantContext, branchId: string | Types.ObjectId | null | undefined) {
  if (!branchId) throw new NotFoundException('Branch not found');
  if (t.branchIds && !t.branchIds.includes(String(branchId))) throw new NotFoundException('Branch not found');
}

/** `findOne` results in tenant services: throw a uniform 404 when nothing matched. */
export function found<T>(doc: T | null | undefined, what = 'Resource'): T {
  if (!doc) throw new NotFoundException(`${what} not found`);
  return doc;
}
