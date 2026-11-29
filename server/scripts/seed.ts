/**
 * Seeds the CycleHub database with demo data.
 *
 *   npm run seed                 # refuses if the CycleHub database already has data
 *   npm run seed -- --reset      # drops the CycleHub database (MONGODB_DB) first
 *
 * Safety: only ever writes to MONGODB_DB (default `cyclehub`), refuses to touch the legacy
 * database named in DATABASE_URL, and refuses NODE_ENV=production unless --allow-production.
 */
import { existsSync } from 'node:fs';
import mongoose from 'mongoose';
import { DEMO_PASSWORD, seedDemo } from './seed-data.js';

if (existsSync('.env')) process.loadEnvFile('.env');

const args = new Set(process.argv.slice(2));
const url = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB || 'cyclehub';

function fail(msg: string): never {
  console.error(`seed: ${msg}`);
  process.exit(1);
}

if (!url) fail('DATABASE_URL is not set');
if (process.env.NODE_ENV === 'production' && !args.has('--allow-production')) fail('refusing to seed with NODE_ENV=production');
const legacyDb = new URL(url.replace(/^mongodb(\+srv)?:/, 'http:')).pathname.replace(/^\//, '');
if (dbName === legacyDb || dbName === 'cycle-control-manager') fail(`MONGODB_DB "${dbName}" is the legacy database; use a separate database such as "cyclehub"`);

const conn = await mongoose.createConnection(url, { dbName, serverSelectionTimeoutMS: 15_000 }).asPromise();
try {
  const existing = (await conn.db!.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name);
  if (existing.length && !args.has('--reset')) fail(`database "${dbName}" already has ${existing.length} collections; re-run with --reset to replace them`);
  if (existing.length) {
    console.log(`seed: dropping database "${dbName}"`);
    await conn.dropDatabase();
  }

  const summary = await seedDemo(conn, { bcryptRounds: Number(process.env.BCRYPT_SALT_ROUNDS) || 12 });
  console.log('seed: building indexes');
  await conn.syncIndexes();
  console.table(summary);
  console.log(`seed: done → database "${dbName}". Demo accounts use the password "${DEMO_PASSWORD}":`);
  console.log('  admin@cyclehub.example (super admin) · owner@ironhorizon.example (business owner)');
  console.log('  riley@ironhorizon.example (staff) · sam@ironhorizon.example (mechanic) · jordan@example.com (customer)');
} finally {
  await conn.close();
}
