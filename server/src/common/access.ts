/**
 * Roles and permissions. A user has one platform `role` (which portal they use);
 * business roles are granted per organization through a Membership.
 */
export const ROLES = ['super_admin', 'business_owner', 'staff', 'mechanic', 'customer'] as const;
export type Role = (typeof ROLES)[number];

export const MEMBERSHIP_ROLES = ['owner', 'staff', 'mechanic'] as const;
export type MembershipRole = (typeof MEMBERSHIP_ROLES)[number];

export const PERMISSIONS = [
  'org:read',
  'org:manage',
  'branches:manage',
  'members:manage',
  'inventory:read',
  'inventory:write',
  'inventory:status',
  'listings:write',
  'rates:write',
  'rentals:read',
  'rentals:manage',
  'rentals:handover',
  'products:write',
  'stock:read',
  'stock:adjust',
  'suppliers:manage',
  'orders:read',
  'orders:fulfil',
  'orders:refund',
  'maintenance:read',
  'maintenance:manage',
  'maintenance:work',
  'customers:read',
  'finance:read',
  'billing:manage',
  'analytics:read',
  'reviews:respond',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const MEMBERSHIP_PERMISSIONS: Record<MembershipRole, readonly Permission[]> = {
  owner: PERMISSIONS,
  staff: [
    'org:read',
    'inventory:read',
    'inventory:status',
    'rentals:read',
    'rentals:manage',
    'rentals:handover',
    'stock:read',
    'stock:adjust',
    'orders:read',
    'orders:fulfil',
    'maintenance:read',
    'customers:read',
  ],
  mechanic: ['org:read', 'inventory:read', 'stock:read', 'maintenance:read', 'maintenance:work'],
};

/** Platform role a membership implies (used when a membership is created). */
export const MEMBERSHIP_TO_ROLE: Record<MembershipRole, Role> = {
  owner: 'business_owner',
  staff: 'staff',
  mechanic: 'mechanic',
};

export interface AuthUser {
  id: string;
  role: Role;
  email: string;
  name: string;
}

/**
 * Resolved organization scope for a request. `branchIds === null` means every branch
 * of the organization (owners); staff and mechanics are limited to their assigned branches.
 */
export interface TenantContext {
  userId: string;
  organizationId: string;
  membershipRole: MembershipRole;
  branchIds: string[] | null;
  permissions: readonly Permission[];
}
