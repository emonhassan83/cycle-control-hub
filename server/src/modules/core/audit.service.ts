import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { AuthUser } from '../../common/access.js';
import { requestContext } from '../../common/throttle.js';
import { M } from '../../database/models.js';
import type { AuditLog } from '../../database/models.js';

export interface AuditEntry {
  actor?: AuthUser | null;
  organizationId?: string | null;
  action: string;
  entity: string;
  entityId?: string;
  data?: Record<string, unknown>;
  ip?: string;
}

/** Append-only log of privileged actions (approvals, refunds, role changes, stock adjustments …). */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);
  constructor(@InjectModel(M.AuditLog) private readonly logs: Model<AuditLog>) {}

  async log(e: AuditEntry): Promise<void> {
    try {
      await this.logs.create({
        actorId: e.actor?.id,
        actorRole: e.actor?.role ?? 'system',
        organizationId: e.organizationId ?? undefined,
        action: e.action,
        entity: e.entity,
        entityId: e.entityId,
        data: e.data ?? null,
        ip: e.ip ?? requestContext.getStore()?.ip,
      });
    } catch (err) {
      // Auditing must never break the business action; surface it in logs instead.
      this.logger.error(`audit write failed for ${e.action}`, err instanceof Error ? err.stack : String(err));
    }
  }
}
