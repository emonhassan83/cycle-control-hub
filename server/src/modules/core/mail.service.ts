import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import type { Env } from '../../config/env.js';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * Sends email through SMTP when EMAIL/APP_PASS are configured; otherwise logs it.
 * In tests messages are kept in `outbox` so flows like password reset can be asserted.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport: Transporter | null;
  private readonly from: string;
  readonly outbox: MailMessage[] = [];

  constructor(private readonly config: ConfigService<Env, true>) {
    const user = config.get('EMAIL', { infer: true });
    const pass = config.get('APP_PASS', { infer: true });
    const isTest = config.get('NODE_ENV', { infer: true }) === 'test';
    this.from = user ? `CycleHub <${user}>` : 'CycleHub <no-reply@cyclehub.local>';
    this.transport =
      user && pass && !isTest
        ? nodemailer.createTransport({
            host: config.get('SMTP_HOST', { infer: true }),
            port: config.get('SMTP_PORT', { infer: true }),
            secure: config.get('SMTP_PORT', { infer: true }) === 465,
            auth: { user, pass },
          })
        : null;
  }

  async send(msg: MailMessage): Promise<boolean> {
    if (this.config.get('NODE_ENV', { infer: true }) === 'test') {
      this.outbox.push(msg);
      return true;
    }
    if (!this.transport) {
      // Bodies can contain reset links, so they are only printed in local development.
      const dev = this.config.get('NODE_ENV', { infer: true }) === 'development';
      this.logger.warn(`[mail disabled] to=${msg.to} subject="${msg.subject}"${dev ? `\n${msg.text}` : ''}`);
      return false;
    }
    try {
      await this.transport.sendMail({ from: this.from, ...msg });
      return true;
    } catch (err) {
      this.logger.error(`mail to ${msg.to} failed`, err instanceof Error ? err.stack : String(err));
      return false;
    }
  }
}
