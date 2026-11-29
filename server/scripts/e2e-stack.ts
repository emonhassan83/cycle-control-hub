/**
 * API for the browser end-to-end tests (`../e2e`): an in-memory MongoDB replica set with a fresh
 * demo seed, then the built API (`dist/main.js`) on E2E_API_PORT (default 5300).
 *
 *   npm run build && npm run e2e:stack
 *
 * Runs with NODE_ENV=test: `.env` is ignored (Atlas and SMTP are never touched) and email goes to
 * the in-memory outbox. Payments run in simulation mode.
 */
import { spawn } from 'node:child_process';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { seedDemo } from './seed-data.js';

const port = process.env.E2E_API_PORT ?? '5300';
const appUrl = process.env.E2E_APP_URL ?? 'http://localhost:3300';

const repl = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
const uri = repl.getUri();
const dbName = 'cyclehub_e2e';

const conn = await mongoose.createConnection(uri, { dbName }).asPromise();
const summary = await seedDemo(conn, { bcryptRounds: 10 });
await conn.syncIndexes();
await conn.close();
console.log(`e2e-stack: seeded ${dbName}`, JSON.stringify(summary));

const env: NodeJS.ProcessEnv = { ...process.env };
Object.assign(env, {
  NODE_ENV: 'test',
  PORT: port,
  DATABASE_URL: uri,
  MONGODB_DB: dbName,
  APP_URL: appUrl,
  CORS_ORIGINS: appUrl,
  JWT_ACCESS_SECRET: 'e2e-access-secret-e2e-access-secret-0123',
  BCRYPT_SALT_ROUNDS: '10',
  GATEWAY_SECRET: process.env.GATEWAY_SECRET ?? 'e2e-gateway-secret-0123456789',
  CRON_SECRET: 'e2e-cron-secret-0123456789',
});
// Stripe and Cloudinary stay unset so payments run in simulation mode.
for (const k of ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'EMAIL', 'APP_PASS']) delete env[k];

// Plain node (not tsx) for the compiled API, so Nest's packages load once.
const api = spawn(process.execPath, ['dist/main.js'], { env, stdio: 'inherit' });
console.log(`e2e-stack: API starting on http://localhost:${port}/api/v1`);

let stopping = false;
const stop = async (code = 0) => {
  if (stopping) return;
  stopping = true;
  api.kill();
  await repl.stop().catch(() => undefined);
  process.exit(code);
};
api.on('exit', (code) => void stop(code ?? 1));
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());
