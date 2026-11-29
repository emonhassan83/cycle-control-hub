import { BadRequestException, Body, Controller, Get, Injectable, Param, Patch, Query } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsIn, IsMongoId, IsOptional, IsString, MaxLength } from 'class-validator';
import type { Model } from 'mongoose';
import { ROLES, type AuthUser } from '../../common/access.js';
import { CurrentUser, Roles } from '../../common/decorators.js';
import { ObjectIdPipe } from '../../common/http.js';
import { paginate, PaginationQueryDto } from '../../common/pagination.js';
import { found } from '../../common/tenant.js';
import { M } from '../../database/models.js';
import type { AuditLog, Membership, RefreshToken, User } from '../../database/models.js';
import { AuditService } from '../core/audit.service.js';

export class AdminUserQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ROLES }) @IsOptional() @IsIn(ROLES) role?: string;
  @ApiPropertyOptional({ enum: ['active', 'invited', 'blocked'] }) @IsOptional() @IsIn(['active', 'invited', 'blocked']) status?: string;
}

export class SetUserStatusDto {
  @ApiProperty({ enum: ['active', 'blocked'] }) @IsIn(['active', 'blocked']) status: 'active' | 'blocked';
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

export class AuditQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsMongoId() organizationId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) entity?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) action?: string;
}

const LIST_FIELDS = 'name email role status lastActiveAt createdAt emailVerifiedAt phone';

@Injectable()
export class AdminUsersService {
  constructor(
    @InjectModel(M.User) private readonly users: Model<User>,
    @InjectModel(M.Membership) private readonly memberships: Model<Membership>,
    @InjectModel(M.RefreshToken) private readonly refreshTokens: Model<RefreshToken>,
    @InjectModel(M.AuditLog) private readonly logs: Model<AuditLog>,
    private readonly audit: AuditService,
  ) {}

  async list(q: AdminUserQueryDto) {
    const filter: Record<string, unknown> = {};
    if (q.role) filter.role = q.role;
    if (q.status) filter.status = q.status;
    const page = await paginate(this.users, filter, q, {
      select: LIST_FIELDS,
      sortable: ['createdAt', 'name', 'lastActiveAt'],
      searchFields: ['name', 'email'],
    });
    // Attach each user's organization (client PlatformUser.organizationId).
    const memberships = await this.memberships
      .find({ userId: { $in: page.data.map((u) => u._id) }, status: 'active' })
      .select('userId organizationId role')
      .lean();
    const byUser = new Map(memberships.map((m) => [String(m.userId), m]));
    page.data.forEach((u) => {
      const m = byUser.get(String(u._id));
      Object.assign(u, { organizationId: m?.organizationId ?? null, membershipRole: m?.role ?? null });
    });
    return page;
  }

  async get(id: string) {
    const user = found(await this.users.findById(id).select('-passwordHash').lean(), 'User');
    const memberships = await this.memberships.find({ userId: id }).populate('organizationId', 'name slug status').lean();
    return { ...user, memberships };
  }

  /** Blocking also ends every session immediately (the access guard re-checks status per request). */
  async setStatus(actor: AuthUser, id: string, dto: SetUserStatusDto) {
    if (id === actor.id) throw new BadRequestException('You cannot change your own status');
    const user = found(await this.users.findById(id).select('role status').lean(), 'User');
    if (user.role === 'super_admin') throw new BadRequestException('Super admin accounts cannot be blocked here');
    if (user.status === 'invited' && dto.status === 'active') throw new BadRequestException('Invited users activate by accepting their invite');
    await this.users.updateOne({ _id: id }, { status: dto.status });
    if (dto.status === 'blocked') await this.refreshTokens.updateMany({ userId: id, revokedAt: null }, { revokedAt: new Date() });
    await this.audit.log({ actor, action: `user.${dto.status}`, entity: 'User', entityId: id, data: { reason: dto.reason } });
    return this.get(id);
  }

  auditLogs(q: AuditQueryDto) {
    const filter: Record<string, unknown> = {};
    if (q.organizationId) filter.organizationId = q.organizationId;
    if (q.entity) filter.entity = q.entity;
    if (q.action) filter.action = q.action;
    return paginate(this.logs, filter, q, {
      defaultSort: { createdAt: -1 },
      sortable: ['createdAt'],
      populate: { path: 'actorId', select: 'name email' },
    });
  }
}

@ApiTags('Admin · Users')
@ApiBearerAuth()
@Roles('super_admin')
@Controller('admin')
export class AdminUsersController {
  constructor(private readonly svc: AdminUsersService) {}

  @Get('users')
  list(@Query() q: AdminUserQueryDto) {
    return this.svc.list(q);
  }

  @Get('users/:id')
  get(@Param('id', ObjectIdPipe) id: string) {
    return this.svc.get(id);
  }

  @Patch('users/:id/status')
  @ApiOperation({ summary: 'Block or unblock a user (audited; blocking ends their sessions)' })
  setStatus(@CurrentUser() actor: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: SetUserStatusDto) {
    return this.svc.setStatus(actor, id, dto);
  }

  @Get('audit-logs')
  auditLogs(@Query() q: AuditQueryDto) {
    return this.svc.auditLogs(q);
  }
}
