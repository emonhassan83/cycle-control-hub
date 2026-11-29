import { Body, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { CurrentUser, Permissions, Public, Roles, Tenant } from '../../common/decorators.js';
import { ObjectIdPipe } from '../../common/http.js';
import {
  AddWishlistDto,
  AdminReviewQueryDto,
  CreateGarageVehicleDto,
  CreateReviewDto,
  ModerateReviewDto,
  NotificationQueryDto,
  OrgReviewResponseDto,
  ReviewListQueryDto,
  ReviewTargetQueryDto,
  UpdateGarageVehicleDto,
  UpdateReviewDto,
  UpdateWishlistDto,
} from './engagement.dto.js';
import { MeService } from './me.service.js';
import { ReviewsService } from './reviews.service.js';

const ORG_HEADER = { name: 'X-Organization-Id', required: false, description: 'Only needed when the caller belongs to several organizations' };

@ApiTags('Reviews')
@Controller('reviews')
export class PublicReviewsController {
  constructor(private readonly svc: ReviewsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Published reviews of a product, model, branch or experience' })
  list(@Query() q: ReviewListQueryDto) {
    return this.svc.list(q);
  }

  @Public()
  @Get('summary')
  @ApiOperation({ summary: 'Average rating, count and 1–5 star distribution' })
  summary(@Query() q: ReviewTargetQueryDto) {
    return this.svc.summary(q);
  }

  @ApiBearerAuth()
  @Post(':id/flag')
  @HttpCode(200)
  @ApiOperation({ summary: 'Report a review for moderation' })
  flag(@Param('id', ObjectIdPipe) id: string) {
    return this.svc.flag(id);
  }
}

@ApiTags('Reviews')
@ApiBearerAuth()
@Controller('me/reviews')
export class MyReviewsController {
  constructor(private readonly svc: ReviewsService) {}

  @Post()
  @ApiOperation({ summary: 'Write a review (one per target; verified when the user bought or rented it)' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateReviewDto) {
    return this.svc.create(user, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateReviewDto) {
    return this.svc.update(user, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.remove(user, id);
  }
}

@ApiTags('Reviews')
@ApiBearerAuth()
@ApiHeader(ORG_HEADER)
@Controller('org/reviews')
export class OrgReviewsController {
  constructor(private readonly svc: ReviewsService) {}

  @Get()
  @Permissions('reviews:respond')
  list(@Tenant() t: TenantContext, @Query() q: AdminReviewQueryDto) {
    return this.svc.listForOrg(t, q);
  }

  @Patch(':id/response')
  @Permissions('reviews:respond')
  respond(@Tenant() t: TenantContext, @Param('id', ObjectIdPipe) id: string, @Body() dto: OrgReviewResponseDto) {
    return this.svc.respond(t, id, dto);
  }
}

@ApiTags('Admin · Reviews')
@ApiBearerAuth()
@Roles('super_admin')
@Controller('admin/reviews')
export class AdminReviewsController {
  constructor(private readonly svc: ReviewsService) {}

  @Get()
  list(@Query() q: AdminReviewQueryDto) {
    return this.svc.adminList(q);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Publish, hide or flag a review (audited)' })
  moderate(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: ModerateReviewDto) {
    return this.svc.moderate(user, id, dto);
  }
}

@ApiTags('Wishlist')
@ApiBearerAuth()
@Controller('me/wishlist')
export class WishlistController {
  constructor(private readonly svc: MeService) {}

  @Get()
  @ApiOperation({ summary: 'Saved items with their current title and price' })
  list(@CurrentUser() user: AuthUser) {
    return this.svc.listWishlist(user);
  }

  @Post()
  @ApiOperation({ summary: 'Save an item (idempotent) and optionally set a price-drop alert' })
  add(@CurrentUser() user: AuthUser, @Body() dto: AddWishlistDto) {
    return this.svc.addWishlist(user, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateWishlistDto) {
    return this.svc.updateWishlist(user, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.removeWishlist(user, id);
  }
}

@ApiTags('Garage')
@ApiBearerAuth()
@Controller('me/garage')
export class GarageController {
  constructor(private readonly svc: MeService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.svc.listGarage(user);
  }

  @Post()
  @ApiOperation({ summary: 'Add a motorcycle (the first one becomes primary; setting a primary unsets the others)' })
  add(@CurrentUser() user: AuthUser, @Body() dto: CreateGarageVehicleDto) {
    return this.svc.addVehicle(user, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateGarageVehicleDto) {
    return this.svc.updateVehicle(user, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.removeVehicle(user, id);
  }
}

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('me/notifications')
export class NotificationsController {
  constructor(private readonly svc: MeService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() q: NotificationQueryDto) {
    return this.svc.listNotifications(user, q);
  }

  @Get('unread-count')
  unreadCount(@CurrentUser() user: AuthUser) {
    return this.svc.unreadCount(user);
  }

  @Post('read-all')
  @HttpCode(200)
  readAll(@CurrentUser() user: AuthUser) {
    return this.svc.markAllRead(user);
  }

  @Patch(':id/read')
  read(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.markRead(user, id);
  }
}

@Module({
  controllers: [
    PublicReviewsController,
    MyReviewsController,
    OrgReviewsController,
    AdminReviewsController,
    WishlistController,
    GarageController,
    NotificationsController,
  ],
  providers: [ReviewsService, MeService],
  exports: [ReviewsService],
})
export class EngagementModule {}
