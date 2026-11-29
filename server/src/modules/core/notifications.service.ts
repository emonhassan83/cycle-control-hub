import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { M } from '../../database/models.js';
import type { Membership, Notification, User } from '../../database/models.js';
import { MailService } from './mail.service.js';

export interface NotifyInput {
  userId: string;
  kind: Notification['kind'];
  title: string;
  body?: string;
  /** Client path, e.g. `/account/rentals/<id>`. */
  link?: string;
  organizationId?: string;
  /** Also send an email (best effort). */
  email?: boolean;
  /** When set, a second notify with the same key is ignored (reminders, webhook retries). */
  dedupeKey?: string;
}

/** In-app notifications (+ optional email). Never throws into the calling business flow. */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectModel(M.Notification) private readonly notifications: Model<Notification>,
    @InjectModel(M.User) private readonly users: Model<User>,
    @InjectModel(M.Membership) private readonly memberships: Model<Membership>,
    private readonly mail: MailService,
  ) {}

  async notify(input: NotifyInput): Promise<void> {
    try {
      await this.notifications.create({
        userId: input.userId,
        organizationId: input.organizationId,
        kind: input.kind,
        title: input.title,
        body: input.body ?? '',
        link: input.link ?? null,
        dedupeKey: input.dedupeKey ?? null,
      });
    } catch (err) {
      if ((err as { code?: number }).code === 11000) return; // already notified (dedupeKey)
      this.logger.error(`notify failed: ${input.title}`, err instanceof Error ? err.stack : String(err));
      return;
    }
    if (input.email) {
      const user = await this.users.findById(input.userId).select('email').lean();
      if (user?.email) await this.mail.send({ to: user.email, subject: input.title, text: input.body ?? input.title });
    }
  }

  /** Notify every active member of an organization holding one of `roles` (e.g. low stock → owners). */
  async notifyOrganization(
    organizationId: string,
    roles: ('owner' | 'staff' | 'mechanic')[],
    input: Omit<NotifyInput, 'userId' | 'organizationId'>,
  ) {
    const members = await this.memberships.find({ organizationId, role: { $in: roles }, status: 'active' }).select('userId').lean();
    await Promise.all(
      members.map((m) =>
        this.notify({ ...input, organizationId, userId: String(m.userId), dedupeKey: input.dedupeKey ? `${input.dedupeKey}:${String(m.userId)}` : undefined }),
      ),
    );
  }
}
