import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { InjectConnection } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import { ThrottlerModule } from '@nestjs/throttler';
import type { Connection } from 'mongoose';
import { LoggerModule } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import { Public } from './common/decorators.js';
import { AccessGuard, JwtAuthGuard } from './common/guards.js';
import { ClientThrottlerGuard } from './common/throttle.js';
import { AllExceptionsFilter, EnvelopeInterceptor } from './common/http.js';
import { validateEnv, type Env } from './config/env.js';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CoreModule } from './modules/core/core.module.js';
import { OrganizationsModule } from './modules/organizations/organizations.module.js';
import { AnalyticsModule } from './modules/analytics/analytics.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { EngagementModule } from './modules/engagement/engagement.module.js';
import { InventoryModule } from './modules/inventory/inventory.module.js';
import { MaintenanceModule } from './modules/maintenance/maintenance.module.js';
import { OrdersModule } from './modules/orders/orders.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { ProductsModule } from './modules/products/products.module.js';
import { RentalsModule } from './modules/rentals/rentals.module.js';
import { UsersModule } from './modules/users/users.module.js';

@ApiTags('Health')
@Controller('health')
class HealthController {
  constructor(@InjectConnection() private readonly conn: Connection) {}

  @Public()
  @Get()
  health() {
    return { status: 'ok', db: this.conn.readyState === 1 ? 'up' : 'down', time: new Date().toISOString() };
  }
}

@Module({
  imports: [
    // Tests get their environment from test/helpers.ts only — never from server/.env.
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv, ignoreEnvFile: process.env.NODE_ENV === 'test' }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const env = config.get('NODE_ENV', { infer: true });
        return {
          pinoHttp: {
            level: env === 'test' ? 'silent' : env === 'production' ? 'info' : 'debug',
            // Correlation id: honour an upstream x-request-id, otherwise generate one.
            genReqId: (req, res) => {
              const id = (req.headers['x-request-id'] as string | undefined) ?? randomUUID();
              res.setHeader('x-request-id', id);
              return id;
            },
            redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
            transport: env === 'development' ? { target: 'pino-pretty', options: { singleLine: true } } : undefined,
          },
        };
      },
    }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get('JWT_ACCESS_SECRET', { infer: true }),
        signOptions: { expiresIn: config.get('ACCESS_TOKEN_TTL', { infer: true }) as never, algorithm: 'HS256' },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    // In-memory, per instance (serverless). Vercel's firewall is the outer limit; see docs/plan.md §12.3.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    DatabaseModule,
    CoreModule,
    AuthModule,
    UsersModule,
    OrganizationsModule,
    PaymentsModule,
    CatalogModule,
    InventoryModule,
    RentalsModule,
    ProductsModule,
    OrdersModule,
    MaintenanceModule,
    EngagementModule,
    AnalyticsModule,
  ],
  controllers: [HealthController],
  providers: [
    // Order matters: rate limit → authenticate → roles/permissions/tenant.
    { provide: APP_GUARD, useClass: ClientThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: AccessGuard },
    { provide: APP_INTERCEPTOR, useClass: EnvelopeInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
