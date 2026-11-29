import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthUser, Permission, Role, TenantContext } from './access.js';

export const IS_PUBLIC = 'cyclehub:public';
export const ROLES_KEY = 'cyclehub:roles';
export const PERMISSIONS_KEY = 'cyclehub:permissions';

/** Skip authentication. If a token is sent anyway it is still read (optional auth). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Restrict to platform roles (e.g. `@Roles('super_admin')`). */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/**
 * Require organization permissions. Resolves the caller's membership into `req.tenant`
 * (inject with `@Tenant()`); requests without a matching active membership get 403.
 */
export const Permissions = (...permissions: Permission[]) => SetMetadata(PERMISSIONS_KEY, permissions);

export type AuthedRequest = Request & { user?: AuthUser; tenant?: TenantContext };

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<AuthedRequest>().user;
});

export const Tenant = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<AuthedRequest>().tenant;
});
