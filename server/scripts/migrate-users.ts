/**
 * Copies legacy Cycle Control Hub user accounts into the CycleHub database (task 2.16, decision Q2).
 *
 *   npm run migrate:users             # dry run: prints what would happen, writes nothing
 *   npm run migrate:users -- --apply  # performs the copy
 *
 * - Reads the legacy `users` collection from the database named in DATABASE_URL (read-only).
 * - Writes only to MONGODB_DB (default `cyclehub`). Legacy data is never modified or deleted.
 * - Roles: admin → super_admin, seller → business_owner (+ a `pending` organization the owner
 *   completes during onboarding), buyer → customer. Soft-deleted legacy users are skipped.
 * - Password hashes are bcrypt in both systems, so users keep their current password.
 * - Idempotent: users already migrated (same legacyId) or whose email already exists are skipped.
 */
import { existsSync } from 'node:fs';
import mongoose, { Types } from 'mongoose';
import { MODEL_SCHEMAS } from '../src/database/models.js';

if (existsSync('.env')) process.loadEnvFile('.env');

const apply = process.argv.includes('--apply');
const url = process.env.DATABASE_URL;
const targetDb = process.env.MONGODB_DB || 'cyclehub';
if (!url) throw new Error('DATABASE_URL is not set');
const legacyDb = new URL(url.replace(/^mongodb(\+srv)?:/, 'http:')).pathname.replace(/^\//, '');
if (!legacyDb) throw new Error('DATABASE_URL has no database name; cannot locate the legacy users collection');
if (legacyDb === targetDb) throw new Error('MONGODB_DB must differ from the legacy database');

const ROLE_MAP: Record<string, 'super_admin' | 'business_owner' | 'customer'> = {
  admin: 'super_admin',
  seller: 'business_owner',
  buyer: 'customer',
};

interface LegacyUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
  password: string;
  contactNumber?: string;
  photoUrl?: string | null;
  role?: string;
  status?: string;
  isDeleted?: boolean;
  passwordChangedAt?: Date;
  createdAt?: Date;
}

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'business';

const client = await mongoose.createConnection(url, { serverSelectionTimeoutMS: 15_000 }).asPromise();
try {
  const legacy = client.useDb(legacyDb, { useCache: true });
  const target = client.useDb(targetDb, { useCache: true });
  const User = target.model('User', MODEL_SCHEMAS.User);
  const Organization = target.model('Organization', MODEL_SCHEMAS.Organization);
  const Membership = target.model('Membership', MODEL_SCHEMAS.Membership);

  const legacyUsers = await legacy.collection<LegacyUser>('users').find({}).toArray();
  const report = { found: legacyUsers.length, migrated: 0, organizations: 0, skippedDeleted: 0, skippedExisting: 0, skippedInvalid: 0 };
  const conflicts: string[] = [];

  for (const u of legacyUsers) {
    if (u.isDeleted) {
      report.skippedDeleted++;
      continue;
    }
    const role = ROLE_MAP[u.role ?? 'buyer'];
    if (!u.email || !u.password?.startsWith('$2') || !role) {
      report.skippedInvalid++;
      conflicts.push(`${u.email ?? String(u._id)}: missing email, non-bcrypt password or unknown role "${u.role}"`);
      continue;
    }
    const email = u.email.trim().toLowerCase();
    const existing = await User.findOne({ $or: [{ legacyId: String(u._id) }, { email }] }).select('legacyId email').lean();
    if (existing) {
      report.skippedExisting++;
      if (existing.legacyId !== String(u._id)) conflicts.push(`${email}: already exists in ${targetDb} (not linked to this legacy user)`);
      continue;
    }

    report.migrated++;
    if (role === 'business_owner') report.organizations++;
    if (!apply) continue;

    await target.transaction(async (session) => {
      const [created] = await User.create(
        [
          {
            name: u.name?.trim() || email,
            email,
            passwordHash: u.password,
            phone: u.contactNumber,
            avatarUrl: u.photoUrl ?? null,
            role,
            status: u.status === 'blocked' ? 'blocked' : 'active',
            passwordChangedAt: u.passwordChangedAt ?? null,
            legacyId: String(u._id),
            createdAt: u.createdAt,
          },
        ],
        { session },
      );
      if (role === 'business_owner') {
        const base = slugify(`${u.name}-business`);
        const slug = (await Organization.exists({ slug: base }).session(session)) ? `${base}-${String(u._id).slice(-5)}` : base;
        const [org] = await Organization.create(
          [{ name: `${u.name?.trim() || 'New'} Business`, slug, status: 'pending', ownerId: created!._id, email, phone: u.contactNumber }],
          { session },
        );
        await Membership.create([{ organizationId: org!._id, userId: created!._id, role: 'owner', branchIds: [] }], { session });
      }
    });
  }

  console.log(`${apply ? 'APPLIED' : 'DRY RUN (no changes written)'} — legacy "${legacyDb}".users → "${targetDb}"`);
  console.table(report);
  if (conflicts.length) console.log(`Needs attention (${conflicts.length}):\n  ${conflicts.join('\n  ')}`);
  if (!apply && report.migrated) console.log('Re-run with --apply to perform the migration.');
} finally {
  await client.close();
}
