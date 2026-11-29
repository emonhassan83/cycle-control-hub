/**
 * Creates/updates the indexes declared in the schemas on MONGODB_DB without touching data.
 * Production runs with autoIndex off, so run this after deploys that change schema indexes:
 *
 *   npm run db:indexes
 *
 * Uniqueness and TTL behaviour (UnitDayLock double-booking guard, WebhookEvent idempotency,
 * expiring holds) depends on these indexes existing.
 */
import { existsSync } from 'node:fs';
import mongoose from 'mongoose';
import { MODEL_SCHEMAS } from '../src/database/models.js';

if (existsSync('.env')) process.loadEnvFile('.env');

const url = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB || 'cyclehub';
if (!url) throw new Error('DATABASE_URL is not set');
const legacyDb = new URL(url.replace(/^mongodb(\+srv)?:/, 'http:')).pathname.replace(/^\//, '');
if (dbName === legacyDb) throw new Error(`MONGODB_DB "${dbName}" is the legacy database`);

const conn = await mongoose.createConnection(url, { dbName, autoIndex: false, serverSelectionTimeoutMS: 15_000 }).asPromise();
try {
  for (const [name, schema] of Object.entries(MODEL_SCHEMAS)) conn.model(name, schema);
  const dropped = await conn.syncIndexes();
  console.log(`indexes synced on "${dbName}"`);
  const changes = Object.entries(dropped).filter(([, idx]) => (idx as string[]).length);
  if (changes.length) console.log('dropped outdated indexes:', Object.fromEntries(changes));
} finally {
  await conn.close();
}
