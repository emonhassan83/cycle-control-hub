import { Controller, ForbiddenException, Get, Headers, HttpCode, Injectable, Logger, Post, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import { timingSafeEqual } from 'node:crypto';
import { Public } from '../../common/decorators.js';
import type { Env } from '../../config/env.js';

export type CronJob = () => Promise<number>;

/**
 * Daily maintenance jobs (Vercel Cron → POST /api/v1/cron/daily). Domains register a job in
 * `onModuleInit`; each returns how many records it touched. Jobs must be idempotent and safe to
 * re-run, because Vercel may retry and the Hobby plan only runs crons once a day.
 */
@Injectable()
export class CronRegistry {
  private readonly jobs = new Map<string, CronJob>();
  register(name: string, job: CronJob) {
    if (this.jobs.has(name)) throw new Error(`Cron job "${name}" registered twice`);
    this.jobs.set(name, job);
  }
  entries() {
    return [...this.jobs.entries()];
  }
}

@ApiExcludeController()
@Controller('cron')
export class CronController {
  private readonly logger = new Logger('Cron');
  constructor(
    private readonly registry: CronRegistry,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Public()
  // Vercel Cron sends GET; POST is kept for manual runs. Both require the CRON_SECRET bearer.
  @Get('daily')
  @Post('daily')
  @HttpCode(200)
  async daily(@Headers('authorization') auth?: string) {
    const secret = this.config.get('CRON_SECRET', { infer: true });
    if (!secret) throw new ServiceUnavailableException('CRON_SECRET is not configured');
    const expected = Buffer.from(`Bearer ${secret}`);
    const given = Buffer.from(auth ?? '');
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new ForbiddenException();

    const results: Record<string, number | string> = {};
    for (const [name, job] of this.registry.entries()) {
      try {
        results[name] = await job();
      } catch (err) {
        // One failing job must not stop the others.
        this.logger.error(`cron job ${name} failed`, err instanceof Error ? err.stack : String(err));
        results[name] = 'failed';
      }
    }
    return results;
  }
}
