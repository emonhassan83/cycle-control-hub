import { requestContextMiddleware } from './common/throttle.js';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import type { Env } from './config/env.js';

export const API_PREFIX = 'api/v1';

/** Shared by main.ts and the e2e tests so both run the exact same HTTP stack. */
export function configureApp(app: INestApplication) {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const express = app as NestExpressApplication;

  express.useLogger(app.get(Logger));
  express.set('trust proxy', 1); // Vercel / reverse proxy → correct req.ip for rate limits and audit
  express.disable('x-powered-by');
  app.use(helmet());
  app.use(cookieParser());
  app.use(requestContextMiddleware);
  app.enableCors({
    origin: config.get('CORS_ORIGINS', { infer: true }),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Organization-Id', 'X-Request-Id', 'Idempotency-Key', 'X-Client-IP', 'X-Gateway-Secret'],
  });
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      stopAtFirstError: false,
    }),
  );

  const doc = new DocumentBuilder()
    .setTitle('CycleHub API')
    .setDescription(
      'Motorcycle rentals, marketplace, parts and business management.\n\n' +
        '**Conventions** — responses are `{ success, data, meta? }`; errors are `{ success: false, statusCode, message, errors? }`. ' +
        'All money is integer USD cents. Dates are ISO-8601 (UTC). `/org/*` routes act on the caller’s organization; ' +
        '`/me/*` on the caller’s own records; `/admin/*` require a super admin.',
    )
    .setVersion('2.0')
    .addBearerAuth()
    .addCookieAuth('ch_rt')
    .build();
  SwaggerModule.setup(`${API_PREFIX}/docs`, app, () => SwaggerModule.createDocument(app, doc), {
    jsonDocumentUrl: `${API_PREFIX}/docs-json`,
  });
  return app;
}
