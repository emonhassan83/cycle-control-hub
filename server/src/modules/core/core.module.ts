import { Global, Module } from '@nestjs/common';
import { AuditService } from './audit.service.js';
import { CronController, CronRegistry } from './cron.js';
import { MailService } from './mail.service.js';
import { NotificationsService } from './notifications.service.js';
import { PaymentHooks } from './payment-hooks.js';
import { UploadsController } from './uploads.js';

export { AuditService, type AuditEntry } from './audit.service.js';
export { CronRegistry, type CronJob } from './cron.js';
export { MailService, type MailMessage } from './mail.service.js';
export { NotificationsService, type NotifyInput } from './notifications.service.js';
export { PaymentHooks, type PaymentHookHandlers, type PaymentPurpose, type PaymentRecord } from './payment-hooks.js';

/** Cross-cutting services available everywhere: audit log, mail, notifications, payment hooks, cron, uploads. */
@Global()
@Module({
  controllers: [CronController, UploadsController],
  providers: [AuditService, MailService, NotificationsService, PaymentHooks, CronRegistry],
  exports: [AuditService, MailService, NotificationsService, PaymentHooks, CronRegistry],
})
export class CoreModule {}
