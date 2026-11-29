import { Body, Controller, Delete, Get, Module, Param, ParseIntPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { CurrentUser, Permissions, Public, Tenant } from '../../common/decorators.js';
import { ObjectIdPipe } from '../../common/http.js';
import { PaginationQueryDto } from '../../common/pagination.js';
import { ProductsModule } from '../products/products.module.js';
import {
  AddNoteDto,
  AddPartDto,
  AddPhotoDto,
  CreateServiceBookingDto,
  CreateServiceOfferingDto,
  CreateWorkOrderDto,
  PublicServicesQueryDto,
  ScheduleWorkOrderDto,
  ServiceHistoryQueryDto,
  SetChecklistDto,
  SetLaborDto,
  SetWorkOrderStatusDto,
  UpdateServiceOfferingDto,
  WorkOrderQueryDto,
} from './maintenance.dto.js';
import { MaintenanceService } from './maintenance.service.js';

const ORG_HEADER = { name: 'X-Organization-Id', required: false, description: 'Only needed when the caller belongs to several organizations' };

@ApiTags('Service')
@Controller('services')
export class PublicServicesController {
  constructor(private readonly svc: MaintenanceService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Active service offerings of approved businesses (optionally for one branch)' })
  list(@Query() q: PublicServicesQueryDto) {
    return this.svc.publicServices(q.branch);
  }
}

@ApiTags('Service · Customer')
@ApiBearerAuth()
@Controller('me')
export class MyServiceController {
  constructor(private readonly svc: MaintenanceService) {}

  @Post('service-bookings')
  book(@CurrentUser() user: AuthUser, @Body() dto: CreateServiceBookingDto) {
    return this.svc.book(user, dto);
  }

  @Get('service-bookings')
  list(@CurrentUser() user: AuthUser, @Query() q: PaginationQueryDto) {
    return this.svc.listMine(user, q);
  }

  @Get('service-bookings/:id')
  get(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.getMine(user, id);
  }

  @Post('service-bookings/:id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.cancelMine(user, id);
  }

  @Post('service-bookings/:id/pay')
  @ApiOperation({ summary: 'Start Stripe checkout for a ready/completed job' })
  pay(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.payMine(user, id);
  }

  @Get('garage/:garageVehicleId/history')
  history(@CurrentUser() user: AuthUser, @Param('garageVehicleId', ObjectIdPipe) id: string) {
    return this.svc.garageHistory(user, id);
  }
}

@ApiTags('Service · Business')
@ApiBearerAuth()
@ApiHeader(ORG_HEADER)
@Controller('org')
export class OrgMaintenanceController {
  constructor(private readonly svc: MaintenanceService) {}

  /* service catalog */

  @Get('service-offerings')
  @Permissions('maintenance:read')
  offerings(@Tenant() t: TenantContext) {
    return this.svc.listOfferings(t);
  }

  @Post('service-offerings')
  @Permissions('maintenance:manage')
  createOffering(@Tenant() t: TenantContext, @CurrentUser() u: AuthUser, @Body() dto: CreateServiceOfferingDto) {
    return this.svc.createOffering(t, u, dto);
  }

  @Patch('service-offerings/:id')
  @Permissions('maintenance:manage')
  updateOffering(@Tenant() t: TenantContext, @CurrentUser() u: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateServiceOfferingDto) {
    return this.svc.updateOffering(t, u, id, dto);
  }

  @Delete('service-offerings/:id')
  @Permissions('maintenance:manage')
  deleteOffering(@Tenant() t: TenantContext, @CurrentUser() u: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.deleteOffering(t, u, id);
  }

  /* history */

  @Get('service-history')
  @Permissions('maintenance:read')
  history(@Tenant() t: TenantContext, @Query() q: ServiceHistoryQueryDto) {
    return this.svc.history(t, q);
  }

  /* work orders */

  @Get('work-orders')
  @Permissions('maintenance:read')
  list(@Tenant() t: TenantContext, @Query() q: WorkOrderQueryDto) {
    return this.svc.list(t, q);
  }

  @Get('work-orders/:id')
  @Permissions('maintenance:read')
  get(@Tenant() t: TenantContext, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.get(t, id);
  }

  @Post('work-orders')
  @Permissions('maintenance:manage')
  create(@Tenant() t: TenantContext, @CurrentUser() u: AuthUser, @Body() dto: CreateWorkOrderDto) {
    return this.svc.create(t, u, dto);
  }

  @Patch('work-orders/:id')
  @Permissions('maintenance:manage')
  @ApiOperation({ summary: 'Schedule, set priority and assign a mechanic' })
  schedule(@Tenant() t: TenantContext, @CurrentUser() u: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: ScheduleWorkOrderDto) {
    return this.svc.schedule(t, u, id, dto);
  }

  @Patch('work-orders/:id/status')
  @Permissions('maintenance:work')
  @ApiOperation({ summary: 'Move a job through its lifecycle (mechanics: own jobs only; scheduling/cancelling is manager-only)' })
  status(@Tenant() t: TenantContext, @CurrentUser() u: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: SetWorkOrderStatusDto) {
    return this.svc.setStatus(t, u, id, dto.status);
  }

  @Post('work-orders/:id/notes')
  @Permissions('maintenance:work')
  note(@Tenant() t: TenantContext, @CurrentUser() u: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: AddNoteDto) {
    return this.svc.addNote(t, u, id, dto.text);
  }

  @Put('work-orders/:id/checklist')
  @Permissions('maintenance:work')
  checklist(@Tenant() t: TenantContext, @Param('id', ObjectIdPipe) id: string, @Body() dto: SetChecklistDto) {
    return this.svc.setChecklist(t, id, dto);
  }

  @Patch('work-orders/:id/labor')
  @Permissions('maintenance:work')
  labor(@Tenant() t: TenantContext, @Param('id', ObjectIdPipe) id: string, @Body() dto: SetLaborDto) {
    return this.svc.setLabor(t, id, dto.laborHours);
  }

  @Post('work-orders/:id/photos')
  @Permissions('maintenance:work')
  photo(@Tenant() t: TenantContext, @Param('id', ObjectIdPipe) id: string, @Body() dto: AddPhotoDto) {
    return this.svc.addPhoto(t, id, dto);
  }

  @Post('work-orders/:id/parts')
  @Permissions('maintenance:work')
  @ApiOperation({ summary: 'Consume a part from branch stock and add it to the job' })
  addPart(@Tenant() t: TenantContext, @CurrentUser() u: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: AddPartDto) {
    return this.svc.addPart(t, u, id, dto);
  }

  @Delete('work-orders/:id/parts/:index')
  @Permissions('maintenance:work')
  removePart(@Tenant() t: TenantContext, @CurrentUser() u: AuthUser, @Param('id', ObjectIdPipe) id: string, @Param('index', ParseIntPipe) index: number) {
    return this.svc.removePart(t, u, id, index);
  }
}

/** Task 2.10: service catalog, customer service bookings and the work-order lifecycle. */
@Module({
  imports: [ProductsModule],
  controllers: [PublicServicesController, MyServiceController, OrgMaintenanceController],
  providers: [MaintenanceService],
  exports: [MaintenanceService],
})
export class MaintenanceModule {}
