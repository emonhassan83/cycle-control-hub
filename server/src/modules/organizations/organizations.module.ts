import { Body, Controller, Get, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { CurrentUser, Permissions, Public, Roles, Tenant } from '../../common/decorators.js';
import { ObjectIdPipe } from '../../common/http.js';
import { AuthModule } from '../auth/auth.module.js';
import {
  AdminOrganizationQueryDto,
  AdminUpdateOrganizationDto,
  ApplyOrganizationDto,
  CreateBranchDto,
  InviteMemberDto,
  SetOrganizationStatusDto,
  UpdateBranchDto,
  UpdateMemberDto,
  UpdateOrganizationDto,
} from './organizations.dto.js';
import { OrganizationsService } from './organizations.service.js';

const ORG_HEADER = { name: 'X-Organization-Id', required: false, description: 'Only needed when the caller belongs to several organizations' };

@ApiTags('Organizations')
@ApiBearerAuth()
@Controller()
export class OrganizationsController {
  constructor(private readonly svc: OrganizationsService) {}

  @Post('organizations/apply')
  @ApiOperation({ summary: 'Apply to list a business (becomes the owner; pending approval)' })
  apply(@CurrentUser() user: AuthUser, @Body() dto: ApplyOrganizationDto) {
    return this.svc.apply(user, dto);
  }

  @Get('org')
  @ApiHeader(ORG_HEADER)
  @Permissions('org:read')
  mine(@Tenant() t: TenantContext) {
    return this.svc.mine(t);
  }

  @Patch('org')
  @ApiHeader(ORG_HEADER)
  @Permissions('org:manage')
  update(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Body() dto: UpdateOrganizationDto) {
    return this.svc.update(t, user, dto);
  }

  @Get('org/branches')
  @ApiHeader(ORG_HEADER)
  @Permissions('org:read')
  @ApiOperation({ summary: 'Branches in the caller’s scope (all for owners, assigned for staff/mechanics)' })
  branches(@Tenant() t: TenantContext) {
    return this.svc.listBranches(t);
  }

  @Post('org/branches')
  @ApiHeader(ORG_HEADER)
  @Permissions('branches:manage')
  createBranch(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Body() dto: CreateBranchDto) {
    return this.svc.createBranch(t, user, dto);
  }

  @Patch('org/branches/:id')
  @ApiHeader(ORG_HEADER)
  @Permissions('branches:manage')
  updateBranch(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateBranchDto) {
    return this.svc.updateBranch(t, user, id, dto);
  }

  @Get('org/members')
  @ApiHeader(ORG_HEADER)
  @Permissions('members:manage')
  members(@Tenant() t: TenantContext) {
    return this.svc.listMembers(t);
  }

  @Post('org/members')
  @ApiHeader(ORG_HEADER)
  @Permissions('members:manage')
  @ApiOperation({ summary: 'Add staff or a mechanic (sends an invite email to new people)' })
  invite(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Body() dto: InviteMemberDto) {
    return this.svc.invite(t, user, dto);
  }

  @Patch('org/members/:id')
  @ApiHeader(ORG_HEADER)
  @Permissions('members:manage')
  updateMember(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateMemberDto) {
    return this.svc.updateMember(t, user, id, dto);
  }
}

@ApiTags('Locations')
@Controller('branches')
export class PublicBranchesController {
  constructor(private readonly svc: OrganizationsService) {}

  @Public()
  @Get()
  list() {
    return this.svc.publicBranches();
  }

  @Public()
  @Get(':slug')
  get(@Param('slug') slug: string) {
    return this.svc.publicBranch(slug);
  }
}

@ApiTags('Admin · Organizations')
@ApiBearerAuth()
@Roles('super_admin')
@Controller('admin/organizations')
export class AdminOrganizationsController {
  constructor(private readonly svc: OrganizationsService) {}

  @Get()
  list(@Query() q: AdminOrganizationQueryDto) {
    return this.svc.adminList(q);
  }

  @Get(':id')
  get(@Param('id', ObjectIdPipe) id: string) {
    return this.svc.adminGet(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Set or clear a business’s commission override (audited)' })
  update(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: AdminUpdateOrganizationDto) {
    return this.svc.adminUpdate(user, id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Approve, suspend or reject a business (audited, emails the owner)' })
  setStatus(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: SetOrganizationStatusDto) {
    return this.svc.setStatus(user, id, dto);
  }
}

@Module({
  imports: [AuthModule],
  controllers: [OrganizationsController, PublicBranchesController, AdminOrganizationsController],
  providers: [OrganizationsService],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}
