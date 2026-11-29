import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { M } from '../database/models.js';
import type { Membership, Organization, User } from '../database/models.js';
import { MEMBERSHIP_PERMISSIONS, type AuthUser, type MembershipRole, type Permission, type Role } from './access.js';
import { IS_PUBLIC, PERMISSIONS_KEY, ROLES_KEY, type AuthedRequest } from './decorators.js';

export interface AccessTokenPayload {
  sub: string;
  role: Role;
  iat: number;
  exp: number;
}

/**
 * Global guard 1: authenticates `Authorization: Bearer <access token>` (fixes legacy D7)
 * and re-checks the user in the database so blocked users and pre-password-change
 * tokens are rejected immediately.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    @InjectModel(M.User) private readonly users: Model<User>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : null;

    if (!token) {
      if (isPublic) return true;
      throw new UnauthorizedException('Authentication required');
    }

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token);
    } catch {
      if (isPublic) return true; // optional auth: treat a bad token as anonymous on public routes
      throw new UnauthorizedException('Invalid or expired token');
    }

    const user = await this.users.findById(payload.sub).select('name email role status passwordChangedAt').lean();
    const stale = user?.passwordChangedAt && payload.iat * 1000 < user.passwordChangedAt.getTime() - 1000;
    if (!user || user.status === 'blocked' || stale) {
      if (isPublic) return true;
      throw new UnauthorizedException('Session is no longer valid');
    }
    req.user = { id: String(user._id), role: user.role as Role, email: user.email, name: user.name } satisfies AuthUser;
    return true;
  }
}

/**
 * Global guard 2: platform roles (`@Roles`) and organization permissions (`@Permissions`).
 * The active organization comes from the caller's memberships — never from a client-supplied
 * id alone. `X-Organization-Id` only selects among the caller's own memberships.
 */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectModel(M.Membership) private readonly memberships: Model<Membership>,
    @InjectModel(M.Organization) private readonly orgs: Model<Organization>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    const permissions = this.reflector.getAllAndOverride<Permission[] | undefined>(PERMISSIONS_KEY, targets);
    if (!roles?.length && !permissions?.length) return true;

    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const user = req.user;
    if (!user) throw new UnauthorizedException('Authentication required');

    if (roles?.length && !roles.includes(user.role)) throw new ForbiddenException('Insufficient role');
    if (!permissions?.length) return true;

    const requested = req.headers['x-organization-id'];
    const filter: Record<string, unknown> = { userId: user.id, status: 'active' };
    if (typeof requested === 'string' && /^[a-f\d]{24}$/i.test(requested)) filter.organizationId = requested;
    const candidates = await this.memberships.find(filter).limit(2).lean();
    if (candidates.length === 0) throw new ForbiddenException('No active organization membership');
    if (candidates.length > 1) throw new ForbiddenException('Several organizations: send X-Organization-Id');
    const m = candidates[0]!;

    const org = await this.orgs.findById(m.organizationId).select('status').lean();
    if (!org || org.status === 'suspended' || org.status === 'rejected') {
      throw new ForbiddenException('Organization is not active');
    }

    const role = m.role as MembershipRole;
    const granted = MEMBERSHIP_PERMISSIONS[role];
    if (!permissions.every((p) => granted.includes(p))) throw new ForbiddenException('Insufficient permissions');

    req.tenant = {
      userId: user.id,
      organizationId: String(m.organizationId),
      membershipRole: role,
      // Owners see every branch; staff/mechanics only assigned ones (none assigned = nothing visible).
      branchIds: role === 'owner' ? null : (m.branchIds ?? []).map(String),
      permissions: granted,
    };
    return true;
  }
}
