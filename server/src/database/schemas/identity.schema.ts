import { Schema, type InferSchemaType } from 'mongoose';
import { MEMBERSHIP_ROLES, ROLES } from '../../common/access.js';
import { addressSchema, assetSchema, baseOptions, ref } from './common.js';

/* --------------------------------------------------------------- User */

export const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true },
    /** Never selected by default. Hashed only when changed (fixes legacy D1/D2). */
    passwordHash: { type: String, required: true, select: false },
    phone: { type: String, trim: true },
    avatarUrl: { type: String, default: null },
    role: { type: String, enum: ROLES, default: 'customer', required: true },
    status: { type: String, enum: ['active', 'invited', 'blocked'], default: 'active' },
    emailVerifiedAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
    lastActiveAt: { type: Date, default: null },
    dateOfBirth: { type: Date, default: null },
    /** Motorcycle licence (Q6): uploaded by the customer, verified by staff at pickup. */
    licence: {
      number: String,
      state: String,
      expiresAt: Date,
      document: { type: assetSchema, default: null },
      verifiedAt: { type: Date, default: null },
      verifiedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    },
    /** Business client profile (Q5): invoices are issued to the company when present. */
    company: {
      name: String,
      taxId: String,
      billingAddress: { type: addressSchema, default: null },
    },
    defaultAddress: { type: addressSchema, default: null },
    stripeCustomerId: { type: String, default: null },
    /** Id in the legacy `users` collection, set by the user migration script. */
    legacyId: { type: String, default: null },
  },
  baseOptions,
);
UserSchema.index({ email: 1 }, { unique: true });
UserSchema.index({ role: 1, status: 1 });
UserSchema.index({ legacyId: 1 }, { unique: true, partialFilterExpression: { legacyId: { $type: 'string' } } });
export type User = InferSchemaType<typeof UserSchema>;

/** Rotating refresh tokens. A reused (already rotated) token revokes its whole family. */
export const RefreshTokenSchema = new Schema(
  {
    userId: ref('User'),
    family: { type: String, required: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
    userAgent: String,
    ip: String,
  },
  baseOptions,
);
RefreshTokenSchema.index({ tokenHash: 1 }, { unique: true });
RefreshTokenSchema.index({ family: 1 });
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export type RefreshToken = InferSchemaType<typeof RefreshTokenSchema>;

/** Single-use tokens for password reset and email verification (stored hashed). */
export const AuthTokenSchema = new Schema(
  {
    userId: ref('User'),
    purpose: { type: String, enum: ['password_reset', 'email_verify', 'invite'], required: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  baseOptions,
);
AuthTokenSchema.index({ tokenHash: 1 }, { unique: true });
AuthTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export type AuthToken = InferSchemaType<typeof AuthTokenSchema>;

/* ------------------------------------------------------- Organization */

export const OrganizationSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    status: { type: String, enum: ['pending', 'approved', 'suspended', 'rejected'], default: 'pending' },
    ownerId: ref('User'),
    email: { type: String, required: true, lowercase: true },
    phone: String,
    website: String,
    description: String,
    logo: { type: assetSchema, default: null },
    address: { type: addressSchema, default: null },
    /** Platform commission in basis points (1000 = 10%); null uses the platform default. */
    commissionBps: { type: Number, default: null, min: 0, max: 5000 },
    planCode: { type: String, default: 'starter' },
    stripeCustomerId: { type: String, default: null },
    stripeAccountId: { type: String, default: null },
    stripeConnectStatus: { type: String, enum: ['not_started', 'pending', 'active', 'restricted'], default: 'not_started' },
    approvedAt: { type: Date, default: null },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    statusReason: { type: String, default: null },
  },
  baseOptions,
);
OrganizationSchema.index({ slug: 1 }, { unique: true });
OrganizationSchema.index({ status: 1, createdAt: -1 });
OrganizationSchema.index({ stripeAccountId: 1 }, { sparse: true });
export type Organization = InferSchemaType<typeof OrganizationSchema>;

export const BranchSchema = new Schema(
  {
    organizationId: ref('Organization'),
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    region: { type: String, default: '' },
    address: { type: String, required: true },
    phone: String,
    hours: { type: String, default: '' },
    blurb: { type: String, default: '' },
    media: { type: String, default: null },
    /** GeoJSON point `[lng, lat]`; omitted entirely when unknown (a partial point breaks the 2dsphere index). */
    location: {
      type: new Schema(
        { type: { type: String, enum: ['Point'], required: true }, coordinates: { type: [Number], required: true } },
        { _id: false },
      ),
      default: undefined,
    },
    timezone: { type: String, default: 'America/Denver' },
    /** Rental rules (Q6) — configurable per branch. */
    rentalRules: {
      minAge: { type: Number, default: 21 },
      mileageLimitPerDay: { type: Number, default: 250 },
      overagePerMileCents: { type: Number, default: 35 },
      pickupTimes: { type: [String], default: ['09:00', '12:00', '15:00'] },
    },
    active: { type: Boolean, default: true },
  },
  baseOptions,
);
BranchSchema.index({ slug: 1 }, { unique: true });
BranchSchema.index({ organizationId: 1, active: 1 });
BranchSchema.index({ location: '2dsphere' }, { sparse: true });
export type Branch = InferSchemaType<typeof BranchSchema>;

/** User ↔ organization ↔ role, with branch scope for staff and mechanics. */
export const MembershipSchema = new Schema(
  {
    organizationId: ref('Organization'),
    userId: ref('User'),
    role: { type: String, enum: MEMBERSHIP_ROLES, required: true },
    /** Empty = all branches (owners). Staff/mechanics must have at least one. */
    branchIds: [{ type: Schema.Types.ObjectId, ref: 'Branch' }],
    status: { type: String, enum: ['active', 'invited', 'disabled'], default: 'active' },
    title: String,
    hourlyRateCents: { type: Number, default: null },
  },
  baseOptions,
);
MembershipSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
MembershipSchema.index({ userId: 1, status: 1 });
MembershipSchema.index({ organizationId: 1, role: 1 });
export type Membership = InferSchemaType<typeof MembershipSchema>;

export const AuditLogSchema = new Schema(
  {
    actorId: ref('User', false),
    actorRole: String,
    organizationId: ref('Organization', false),
    action: { type: String, required: true },
    entity: { type: String, required: true },
    entityId: String,
    data: { type: Schema.Types.Mixed, default: null },
    ip: String,
  },
  { ...baseOptions, timestamps: { createdAt: true, updatedAt: false } },
);
AuditLogSchema.index({ organizationId: 1, createdAt: -1 });
AuditLogSchema.index({ entity: 1, entityId: 1 });
AuditLogSchema.index({ createdAt: -1 });
export type AuditLog = InferSchemaType<typeof AuditLogSchema>;
