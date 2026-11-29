import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import type { Connection, Model } from 'mongoose';
import request from 'supertest';
import type { ModelName } from '../src/database/models.js';

export interface TestContext {
  app: INestApplication;
  http: ReturnType<typeof request>;
  model: <T = any>(name: ModelName) => Model<T>;
  conn: Connection;
  close: () => Promise<void>;
}

/**
 * Boots the full app (same guards, pipes, filters as production) against an in-memory
 * MongoDB replica set, so transactions work and Atlas is never touched.
 */
export async function createTestApp(env: Record<string, string> = {}): Promise<TestContext> {
  const repl = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: repl.getUri(),
    MONGODB_DB: 'cyclehub_test',
    JWT_ACCESS_SECRET: 'test-secret-test-secret-test-secret-0123',
    APP_URL: 'http://localhost:3000',
    CORS_ORIGINS: 'http://localhost:3000',
    BCRYPT_SALT_ROUNDS: '10',
    ...env,
  });

  // Imported after the env is set: ConfigModule validates at import/boot time.
  const { AppModule } = await import('../src/app.module.js');
  const { configureApp } = await import('../src/app.setup.js');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication({ rawBody: true });
  configureApp(app);
  await app.init();

  const conn = app.get<Connection>(getConnectionToken());
  await conn.syncIndexes();

  return {
    app,
    http: request(app.getHttpServer()),
    model: (name) => app.get(getModelToken(name)),
    conn,
    close: async () => {
      await app.close();
      await repl.stop();
    },
  };
}

export const API = '/api/v1';

/** Registers (or signs in) and returns the access token + refresh cookie. */
export async function signUp(ctx: TestContext, email: string, password = 'Password123', name = 'Test Rider') {
  const res = await ctx.http.post(`${API}/auth/register`).send({ name, email, password });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.data.accessToken as string, userId: res.body.data.user.id as string, cookie: res.headers['set-cookie'] };
}

export async function signIn(ctx: TestContext, email: string, password = 'Password123') {
  const res = await ctx.http.post(`${API}/auth/login`).send({ email, password });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.data.accessToken as string, userId: res.body.data.user.id as string, cookie: res.headers['set-cookie'] };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/**
 * Access token for a user already in the database, signed the way login signs it. Bulk tests use
 * this instead of POST /auth/login, which is throttled to 10 requests per minute per IP.
 */
export async function actAs(ctx: TestContext, email: string): Promise<{ token: string; userId: string; role: string }> {
  const user = await ctx.model('User').findOne({ email }).select('role').lean();
  if (!user) throw new Error(`no seeded user ${email}`);
  const userId = String(user._id);
  const token = await ctx.app.get(JwtService).signAsync({ sub: userId, role: user.role });
  return { token, userId, role: user.role };
}

/** Adult customer created straight in the database (the register route is rate limited too). */
export async function createCustomer(ctx: TestContext, email: string, name = 'Test Rider') {
  await ctx.model('User').create({
    name,
    email,
    passwordHash: 'not-used-in-tests',
    role: 'customer',
    status: 'active',
    emailVerifiedAt: new Date(),
    dateOfBirth: new Date('1988-04-12T00:00:00Z'),
  });
  return actAs(ctx, email);
}
