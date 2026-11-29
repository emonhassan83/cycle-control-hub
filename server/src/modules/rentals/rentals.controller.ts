import { Body, Controller, Delete, Get, HttpCode, Ip, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { CurrentUser, Permissions, Public, Tenant } from '../../common/decorators.js';
import { ObjectIdPipe } from '../../common/http.js';
import { BookingsService, FREE_CANCELLATION_HOURS } from './bookings.service.js';
import { OrgBookingsService } from './org-bookings.service.js';
import { RatesService } from './rates.service.js';
import {
  AvailabilityQueryDto,
  BookingQueryDto,
  CancelBookingDto,
  CheckoutBookingDto,
  CreateBookingDto,
  CreateRentalExtraDto,
  CreateRentalRateDto,
  OrgBookingQueryDto,
  QuoteDto,
  RentalExtraQueryDto,
  RentalRateQueryDto,
  RentalSearchQueryDto,
  ReturnBookingDto,
  UpdateBookingDto,
  UpdateRentalExtraDto,
  UpdateRentalRateDto,
} from './rentals.dto.js';
import { RentalsService } from './rentals.service.js';

const ORG_HEADER = { name: 'X-Organization-Id', required: false, description: 'Only needed when the caller belongs to several organizations' };

@ApiTags('Rentals')
@Controller('rentals')
export class PublicRentalsController {
  constructor(private readonly svc: RentalsService) {}

  @Public()
  @Get('search')
  @ApiOperation({ summary: 'Rental offers (one per active rate) with units available for the dates' })
  search(@Query() q: RentalSearchQueryDto) {
    return this.svc.search(q);
  }

  @Public()
  @Get('offers/:id')
  @ApiOperation({ summary: 'Offer details: model, branch, insurance tiers, add-ons and rental rules' })
  offer(@Param('id', ObjectIdPipe) id: string) {
    return this.svc.offer(id);
  }

  @Public()
  @Get('offers/:id/availability')
  @ApiOperation({ summary: 'Units available per day (calendar, up to 92 days)' })
  availability(@Param('id', ObjectIdPipe) id: string, @Query() q: AvailabilityQueryDto) {
    return this.svc.calendar(id, q);
  }

  @Public()
  @Post('quote')
  @HttpCode(200)
  @ApiOperation({ summary: 'Price breakdown for dates, insurance and add-ons (cents)' })
  quote(@Body() dto: QuoteDto) {
    return this.svc.quote(dto);
  }
}

@ApiTags('Rentals · Me')
@ApiBearerAuth()
@Controller('me/bookings')
export class MyBookingsController {
  constructor(private readonly svc: BookingsService) {}

  @Post()
  @ApiOperation({ summary: 'Book a rental: holds a unit for 30 minutes and returns the Stripe Checkout URL' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBookingDto, @Ip() ip: string) {
    return this.svc.create(user, dto, ip);
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() q: BookingQueryDto) {
    return this.svc.listMine(user, q);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.getMine(user, id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: `Cancel; full refund when at least ${FREE_CANCELLATION_HOURS} h before pickup, none after` })
  cancel(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.cancelMine(user, id);
  }
}

@ApiTags('Rentals · Business')
@ApiBearerAuth()
@ApiHeader(ORG_HEADER)
@Controller('org')
export class OrgRentalsController {
  constructor(
    private readonly rates: RatesService,
    private readonly bookings: OrgBookingsService,
  ) {}

  /* --------------------------------------------------------------- rates */

  @Get('rental-rates')
  @Permissions('rentals:read')
  listRates(@Tenant() t: TenantContext, @Query() q: RentalRateQueryDto) {
    return this.rates.listRates(t, q);
  }

  @Get('rental-rates/:id')
  @Permissions('rentals:read')
  getRate(@Tenant() t: TenantContext, @Param('id', ObjectIdPipe) id: string) {
    return this.rates.getRate(t, id);
  }

  @Post('rental-rates')
  @Permissions('rates:write')
  @ApiOperation({ summary: 'Create the rate for a model at a branch (one per branch + model)' })
  createRate(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Body() dto: CreateRentalRateDto) {
    return this.rates.createRate(t, user, dto);
  }

  @Patch('rental-rates/:id')
  @Permissions('rates:write')
  updateRate(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateRentalRateDto) {
    return this.rates.updateRate(t, user, id, dto);
  }

  @Delete('rental-rates/:id')
  @Permissions('rates:write')
  deleteRate(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.rates.deleteRate(t, user, id);
  }

  /* -------------------------------------------------------------- extras */

  @Get('rental-extras')
  @Permissions('rentals:read')
  listExtras(@Tenant() t: TenantContext, @Query() q: RentalExtraQueryDto) {
    return this.rates.listExtras(t, q);
  }

  @Post('rental-extras')
  @Permissions('rates:write')
  @ApiOperation({ summary: 'Create an add-on or an insurance tier (basic / premium)' })
  createExtra(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Body() dto: CreateRentalExtraDto) {
    return this.rates.createExtra(t, user, dto);
  }

  @Patch('rental-extras/:id')
  @Permissions('rates:write')
  updateExtra(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateRentalExtraDto) {
    return this.rates.updateExtra(t, user, id, dto);
  }

  @Delete('rental-extras/:id')
  @Permissions('rates:write')
  deleteExtra(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.rates.deleteExtra(t, user, id);
  }

  /* ------------------------------------------------------------ bookings */

  @Get('bookings')
  @Permissions('rentals:read')
  listBookings(@Tenant() t: TenantContext, @Query() q: OrgBookingQueryDto) {
    return this.bookings.list(t, q);
  }

  @Get('bookings/today')
  @Permissions('rentals:read')
  @ApiOperation({ summary: 'Today’s pickups, returns and overdue returns (UTC day)' })
  today(@Tenant() t: TenantContext) {
    return this.bookings.today(t);
  }

  @Get('bookings/:id')
  @Permissions('rentals:read')
  getBooking(@Tenant() t: TenantContext, @Param('id', ObjectIdPipe) id: string) {
    return this.bookings.get(t, id);
  }

  @Patch('bookings/:id')
  @Permissions('rentals:manage')
  @ApiOperation({ summary: 'Update notes or reassign to another unit of the same model and branch' })
  updateBooking(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateBookingDto) {
    return this.bookings.update(t, user, id, dto);
  }

  @Post('bookings/:id/checkout')
  @HttpCode(200)
  @Permissions('rentals:handover')
  @ApiOperation({ summary: 'Handover: verify licence, place the deposit hold (402 on failure), record inspection' })
  checkout(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: CheckoutBookingDto) {
    return this.bookings.checkout(t, user, id, dto);
  }

  @Post('bookings/:id/return')
  @HttpCode(200)
  @Permissions('rentals:handover')
  @ApiOperation({ summary: 'Return: inspection, mileage overage and damage settled against the deposit' })
  returnBooking(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: ReturnBookingDto) {
    return this.bookings.returnBooking(t, user, id, dto);
  }

  @Post('bookings/:id/cancel')
  @HttpCode(200)
  @Permissions('rentals:manage')
  @ApiOperation({ summary: 'Cancel an upcoming booking, optionally refunding (refund only on already-cancelled bookings)' })
  cancel(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: CancelBookingDto) {
    return this.bookings.cancel(t, user, id, dto);
  }
}
