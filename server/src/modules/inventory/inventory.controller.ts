import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { CurrentUser, Permissions, Public, Tenant } from '../../common/decorators.js';
import { ObjectIdPipe } from '../../common/http.js';
import {
  CreateListingDto,
  CreateUnitDto,
  ListingQueryDto,
  MarketplaceQueryDto,
  SetUnitStatusDto,
  UnitQueryDto,
  UpdateListingDto,
  UpdateUnitDto,
} from './inventory.dto.js';
import { InventoryService } from './inventory.service.js';

const ORG_HEADER = { name: 'X-Organization-Id', required: false, description: 'Only needed when the caller belongs to several organizations' };

@ApiTags('Org · Inventory')
@ApiBearerAuth()
@ApiHeader(ORG_HEADER)
@Controller('org/inventory')
export class OrgInventoryController {
  constructor(private readonly svc: InventoryService) {}

  @Get()
  @Permissions('inventory:read')
  list(@Tenant() t: TenantContext, @Query() q: UnitQueryDto) {
    return this.svc.list(t, q);
  }

  @Post()
  @Permissions('inventory:write')
  create(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Body() dto: CreateUnitDto) {
    return this.svc.create(t, user, dto);
  }

  @Get(':id')
  @Permissions('inventory:read')
  get(@Tenant() t: TenantContext, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.get(t, id);
  }

  @Patch(':id')
  @Permissions('inventory:write')
  update(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateUnitDto) {
    return this.svc.update(t, user, id, dto);
  }

  @Patch(':id/status')
  @Permissions('inventory:status')
  setStatus(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: SetUnitStatusDto) {
    return this.svc.setStatus(t, user, id, dto);
  }
}

@ApiTags('Org · Listings')
@ApiBearerAuth()
@ApiHeader(ORG_HEADER)
@Controller('org/listings')
export class OrgListingsController {
  constructor(private readonly svc: InventoryService) {}

  @Get()
  @Permissions('inventory:read')
  list(@Tenant() t: TenantContext, @Query() q: ListingQueryDto) {
    return this.svc.listListings(t, q);
  }

  @Post()
  @Permissions('listings:write')
  create(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Body() dto: CreateListingDto) {
    return this.svc.createListing(t, user, dto);
  }

  @Get(':id')
  @Permissions('inventory:read')
  get(@Tenant() t: TenantContext, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.getListing(t, id);
  }

  @Patch(':id')
  @Permissions('listings:write')
  update(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateListingDto) {
    return this.svc.updateListing(t, user, id, dto);
  }

  @Post(':id/publish')
  @Permissions('listings:write')
  publish(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.publish(t, user, id);
  }

  @Post(':id/unpublish')
  @Permissions('listings:write')
  unpublish(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.unpublish(t, user, id);
  }

  @Post(':id/mark-sold')
  @Permissions('listings:write')
  markSold(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.markSold(t, user, id);
  }
}

@ApiTags('Marketplace')
@Public()
@Controller('listings')
export class PublicListingsController {
  constructor(private readonly svc: InventoryService) {}

  @Get()
  search(@Query() q: MarketplaceQueryDto) {
    return this.svc.marketplace(q);
  }

  @Get(':slug')
  get(@Param('slug') slug: string) {
    return this.svc.marketplaceListing(slug);
  }
}
