import { Controller, Get, Module } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { CurrentUser, Permissions, Roles, Tenant } from '../../common/decorators.js';
import { AnalyticsService } from './analytics.service.js';

const ORG_HEADER = { name: 'X-Organization-Id', required: false, description: 'Only needed when the caller belongs to several organizations' };

@ApiTags('Admin · Analytics')
@ApiBearerAuth()
@Roles('super_admin')
@Controller('admin/analytics')
export class AdminAnalyticsController {
  constructor(private readonly svc: AnalyticsService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Platform GMV, fees, counts, 12-month revenue by purpose and top organizations' })
  overview() {
    return this.svc.adminOverview();
  }
}

@ApiTags('Org · Analytics')
@ApiBearerAuth()
@ApiHeader(ORG_HEADER)
@Controller('org/analytics')
export class OrgAnalyticsController {
  constructor(private readonly svc: AnalyticsService) {}

  @Get('overview')
  @Permissions('analytics:read')
  @ApiOperation({ summary: 'Business dashboard: revenue, utilization, bookings, top models, stock, work orders, rating' })
  overview(@Tenant() t: TenantContext) {
    return this.svc.orgOverview(t);
  }

  @Get('branches')
  @Permissions('analytics:read')
  @ApiOperation({ summary: 'Per-branch revenue (30 days), utilization and fleet size' })
  branches(@Tenant() t: TenantContext) {
    return this.svc.orgBranches(t);
  }

  @Get('staff')
  @Permissions('rentals:read')
  @ApiOperation({ summary: 'Staff dashboard counts within the caller’s branches' })
  staff(@Tenant() t: TenantContext) {
    return this.svc.staffOverview(t);
  }

  @Get('mechanic')
  @Permissions('maintenance:work')
  @ApiOperation({ summary: 'Mechanic dashboard: own open jobs, this week’s output, upcoming scheduled jobs' })
  mechanic(@Tenant() t: TenantContext) {
    return this.svc.mechanicOverview(t);
  }
}

@ApiTags('Account · Dashboard')
@ApiBearerAuth()
@Controller('me/dashboard')
export class CustomerDashboardController {
  constructor(private readonly svc: AnalyticsService) {}

  @Get()
  @ApiOperation({ summary: 'Next booking, recent orders, garage service reminders, unread count, subscription' })
  dashboard(@CurrentUser() user: AuthUser) {
    return this.svc.customerDashboard(user);
  }
}

@Module({
  controllers: [AdminAnalyticsController, OrgAnalyticsController, CustomerDashboardController],
  providers: [AnalyticsService],
})
export class AnalyticsModule {}
