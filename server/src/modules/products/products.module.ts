import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { CurrentUser, Permissions, Public, Tenant } from '../../common/decorators.js';
import { ObjectIdPipe } from '../../common/http.js';
import { PaginationQueryDto } from '../../common/pagination.js';
import { InventoryService } from './inventory.service.js';
import {
  AdjustStockDto,
  CreateProductDto,
  CreatePurchaseOrderDto,
  CreateSupplierDto,
  FitsQueryDto,
  MovementQueryDto,
  OrgProductQueryDto,
  ProductQueryDto,
  PurchaseOrderQueryDto,
  ReceivePurchaseOrderDto,
  StockQueryDto,
  UpdateProductDto,
  UpdateStockLevelDto,
  UpdateSupplierDto,
} from './products.dto.js';
import { ProductsService } from './products.service.js';
import { StockService } from './stock.service.js';

const ORG_HEADER = { name: 'X-Organization-Id', required: false, description: 'Only needed when the caller belongs to several organizations' };

@ApiTags('Products')
@Controller('products')
export class PublicProductsController {
  constructor(private readonly svc: ProductsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Browse products (filters, vehicle fitment, stock state)' })
  list(@Query() q: ProductQueryDto) {
    return this.svc.list(q);
  }

  @Public()
  @Get(':slug')
  detail(@Param('slug') slug: string) {
    return this.svc.detail(slug);
  }

  @Public()
  @Get(':slug/fits')
  fits(@Param('slug') slug: string, @Query() q: FitsQueryDto) {
    return this.svc.fits(slug, q);
  }
}

@ApiTags('Org · Products')
@ApiBearerAuth()
@ApiHeader(ORG_HEADER)
@Controller('org/products')
export class OrgProductsController {
  constructor(private readonly svc: ProductsService) {}

  @Get()
  @Permissions('stock:read')
  list(@Tenant() t: TenantContext, @Query() q: OrgProductQueryDto) {
    return this.svc.listForOrg(t, q);
  }

  @Get(':id')
  @Permissions('stock:read')
  get(@Tenant() t: TenantContext, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.getForOrg(t, id);
  }

  @Post()
  @Permissions('products:write')
  create(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Body() dto: CreateProductDto) {
    return this.svc.create(t, user, dto);
  }

  @Patch(':id')
  @Permissions('products:write')
  update(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateProductDto) {
    return this.svc.update(t, user, id, dto);
  }

  @Delete(':id')
  @Permissions('products:write')
  @ApiOperation({ summary: 'Archive (products are never hard-deleted)' })
  archive(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.archive(t, user, id);
  }
}

@ApiTags('Org · Stock')
@ApiBearerAuth()
@ApiHeader(ORG_HEADER)
@Controller('org/stock')
export class OrgStockController {
  constructor(private readonly svc: InventoryService) {}

  @Get()
  @Permissions('stock:read')
  list(@Tenant() t: TenantContext, @Query() q: StockQueryDto) {
    return this.svc.listStock(t, q);
  }

  @Get('movements')
  @Permissions('stock:read')
  movements(@Tenant() t: TenantContext, @Query() q: MovementQueryDto) {
    return this.svc.listMovements(t, q);
  }

  @Post('adjust')
  @Permissions('stock:adjust')
  adjust(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Body() dto: AdjustStockDto) {
    return this.svc.adjust(t, user, dto);
  }

  @Patch(':id')
  @Permissions('stock:adjust')
  update(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateStockLevelDto) {
    return this.svc.updateLevel(t, user, id, dto);
  }
}

@ApiTags('Org · Suppliers')
@ApiBearerAuth()
@ApiHeader(ORG_HEADER)
@Controller('org/suppliers')
export class OrgSuppliersController {
  constructor(private readonly svc: InventoryService) {}

  @Get()
  @Permissions('suppliers:manage')
  list(@Tenant() t: TenantContext, @Query() q: PaginationQueryDto) {
    return this.svc.listSuppliers(t, q);
  }

  @Post()
  @Permissions('suppliers:manage')
  create(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Body() dto: CreateSupplierDto) {
    return this.svc.createSupplier(t, user, dto);
  }

  @Get(':id')
  @Permissions('suppliers:manage')
  get(@Tenant() t: TenantContext, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.getSupplier(t, id);
  }

  @Patch(':id')
  @Permissions('suppliers:manage')
  update(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateSupplierDto) {
    return this.svc.updateSupplier(t, user, id, dto);
  }

  @Delete(':id')
  @Permissions('suppliers:manage')
  async remove(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    await this.svc.deleteSupplier(t, user, id);
    return { deleted: true };
  }
}

@ApiTags('Org · Purchase orders')
@ApiBearerAuth()
@ApiHeader(ORG_HEADER)
@Controller('org/purchase-orders')
export class OrgPurchaseOrdersController {
  constructor(private readonly svc: InventoryService) {}

  @Get()
  @Permissions('suppliers:manage')
  list(@Tenant() t: TenantContext, @Query() q: PurchaseOrderQueryDto) {
    return this.svc.listPurchaseOrders(t, q);
  }

  @Get(':id')
  @Permissions('suppliers:manage')
  get(@Tenant() t: TenantContext, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.getPurchaseOrder(t, id);
  }

  @Post()
  @Permissions('suppliers:manage')
  create(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Body() dto: CreatePurchaseOrderDto) {
    return this.svc.createPurchaseOrder(t, user, dto);
  }

  @Post(':id/order')
  @Permissions('suppliers:manage')
  order(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.placePurchaseOrder(t, user, id);
  }

  @Post(':id/receive')
  @Permissions('suppliers:manage')
  receive(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: ReceivePurchaseOrderDto) {
    return this.svc.receivePurchaseOrder(t, user, id, dto);
  }

  @Post(':id/cancel')
  @Permissions('suppliers:manage')
  cancel(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.cancelPurchaseOrder(t, user, id);
  }
}

/** Exports StockService for orders and maintenance. */
@Module({
  controllers: [PublicProductsController, OrgProductsController, OrgStockController, OrgSuppliersController, OrgPurchaseOrdersController],
  providers: [StockService, ProductsService, InventoryService],
  exports: [StockService],
})
export class ProductsModule {}
