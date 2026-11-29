import { MEMBERSHIP_PERMISSIONS, MEMBERSHIP_TO_ROLE, PERMISSIONS, type Permission } from './access.js';

/** Owner-only permissions: staff and mechanics must never hold these (server/README "Permissions"). */
const OWNER_ONLY: Permission[] = [
  'org:manage',
  'branches:manage',
  'members:manage',
  'rates:write',
  'products:write',
  'suppliers:manage',
  'orders:refund',
  'billing:manage',
  'finance:read',
  'analytics:read',
  'reviews:respond',
  'maintenance:manage',
  'listings:write',
];

describe('membership permission model', () => {
  it('owners hold every permission', () => {
    expect([...MEMBERSHIP_PERMISSIONS.owner].sort()).toEqual([...PERMISSIONS].sort());
  });

  it('every permission granted to a membership role is a known permission', () => {
    for (const perms of Object.values(MEMBERSHIP_PERMISSIONS)) {
      for (const p of perms) expect(PERMISSIONS).toContain(p);
    }
  });

  it('staff lack every owner-only permission (members, branches, refunds, billing, finance)', () => {
    for (const p of OWNER_ONLY) expect(MEMBERSHIP_PERMISSIONS.staff, p).not.toContain(p);
  });

  it('mechanics lack every owner-only permission and all rental, order and stock-adjust rights', () => {
    for (const p of OWNER_ONLY) expect(MEMBERSHIP_PERMISSIONS.mechanic, p).not.toContain(p);
    for (const p of ['rentals:read', 'rentals:manage', 'rentals:handover', 'orders:read', 'orders:fulfil', 'stock:adjust', 'inventory:write'] as const) {
      expect(MEMBERSHIP_PERMISSIONS.mechanic, p).not.toContain(p);
    }
  });

  it('staff can run handovers and returns (rentals:handover) but cannot refund orders or change rates', () => {
    expect(MEMBERSHIP_PERMISSIONS.staff).toContain('rentals:handover');
    expect(MEMBERSHIP_PERMISSIONS.staff).not.toContain('orders:refund');
    expect(MEMBERSHIP_PERMISSIONS.staff).not.toContain('rates:write');
  });

  it('mechanics can only work on maintenance and read inventory', () => {
    expect([...MEMBERSHIP_PERMISSIONS.mechanic].sort()).toEqual(['inventory:read', 'maintenance:read', 'maintenance:work', 'org:read', 'stock:read'].sort());
  });

  it('memberships map to business and staff platform roles only; customers and admins get no organization role', () => {
    expect(MEMBERSHIP_TO_ROLE).toEqual({ owner: 'business_owner', staff: 'staff', mechanic: 'mechanic' });
    const mapped = Object.values(MEMBERSHIP_TO_ROLE);
    expect(mapped).not.toContain('customer');
    expect(mapped).not.toContain('super_admin');
  });
});
