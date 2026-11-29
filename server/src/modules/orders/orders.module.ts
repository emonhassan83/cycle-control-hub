import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { CurrentUser, Permissions, Roles, Tenant } from '../../common/decorators.js';
import { ObjectIdPipe } from '../../common/http.js';
import { PaginationQueryDto } from '../../common/pagination.js';
import { ProductsModule } from '../products/products.module.js';
import { CartService } from './cart.service.js';
import { CheckoutService } from './checkout.service.js';
import { CouponsService } from './coupons.service.js';
import {
  CheckoutDto,
  CouponCodeDto,
  CreateCouponDto,
  InvoiceQueryDto,
  MyOrdersQueryDto,
  OrgOrdersQueryDto,
  RefundOrderDto,
  SetCartItemDto,
  UpdateCouponDto,
  UpdateOrderStatusDto,
} from './orders.dto.js';
import { OrdersService } from './orders.service.js';

const ORG_HEADER = { name: 'X-Organization-Id', required: false, description: 'Only needed when the caller belongs to several organizations' };

@ApiTags('Cart & checkout')
@ApiBearerAuth()
@Controller('me')
export class CartController {
  constructor(
    private readonly cart: CartService,
    private readonly checkout: CheckoutService,
  ) {}

  @Get('cart')
  get(@CurrentUser() user: AuthUser) {
    return this.cart.get(user.id);
  }

  @Put('cart/items')
  setItem(@CurrentUser() user: AuthUser, @Body() dto: SetCartItemDto) {
    return this.cart.setItem(user.id, dto);
  }

  @Delete('cart/items/:productId')
  removeItem(@CurrentUser() user: AuthUser, @Param('productId', ObjectIdPipe) productId: string) {
    return this.cart.removeItem(user.id, productId);
  }

  @Delete('cart')
  clear(@CurrentUser() user: AuthUser) {
    return this.cart.clear(user.id);
  }

  @Post('cart/coupon')
  @ApiOperation({ summary: 'Preview a coupon discount on the current cart' })
  coupon(@CurrentUser() user: AuthUser, @Body() dto: CouponCodeDto) {
    return this.cart.previewCoupon(user.id, dto.code);
  }

  @Post('checkout')
  @ApiOperation({ summary: 'Reserve stock, create one order per seller location and start Stripe Checkout' })
  start(@CurrentUser() user: AuthUser, @Body() dto: CheckoutDto) {
    return this.checkout.checkout(user, dto);
  }
}

@ApiTags('My orders')
@ApiBearerAuth()
@Controller('me')
export class MyOrdersController {
  constructor(private readonly svc: OrdersService) {}

  @Get('orders')
  orders(@CurrentUser() user: AuthUser, @Query() q: MyOrdersQueryDto) {
    return this.svc.listMine(user.id, q);
  }

  @Get('orders/:id')
  order(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.getMine(user.id, id);
  }

  @Get('invoices')
  invoices(@CurrentUser() user: AuthUser, @Query() q: InvoiceQueryDto) {
    return this.svc.listMyInvoices(user.id, q);
  }

  @Get('invoices/:id')
  invoice(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.getMyInvoice(user.id, id);
  }
}

@ApiTags('Org · Orders')
@ApiBearerAuth()
@ApiHeader(ORG_HEADER)
@Controller('org')
export class OrgOrdersController {
  constructor(private readonly svc: OrdersService) {}

  @Get('orders')
  @Permissions('orders:read')
  list(@Tenant() t: TenantContext, @Query() q: OrgOrdersQueryDto) {
    return this.svc.listForOrg(t, q);
  }

  @Get('orders/:id')
  @Permissions('orders:read')
  get(@Tenant() t: TenantContext, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.getForOrg(t, id);
  }

  @Patch('orders/:id/status')
  @Permissions('orders:fulfil')
  status(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateOrderStatusDto) {
    return this.svc.updateStatus(t, user, id, dto);
  }

  @Post('orders/:id/refund')
  @Permissions('orders:refund')
  refund(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: RefundOrderDto) {
    return this.svc.refund(t, user, id, dto);
  }

  @Get('invoices')
  @Permissions('finance:read')
  invoices(@Tenant() t: TenantContext, @Query() q: InvoiceQueryDto) {
    return this.svc.listInvoicesForOrg(t, q);
  }
}

@ApiTags('Org · Coupons')
@ApiBearerAuth()
@ApiHeader(ORG_HEADER)
@Controller('org/coupons')
export class OrgCouponsController {
  constructor(private readonly svc: CouponsService) {}

  @Get()
  @Permissions('org:manage')
  list(@Tenant() t: TenantContext, @Query() q: PaginationQueryDto) {
    return this.svc.list(t, q);
  }

  @Get(':id')
  @Permissions('org:manage')
  get(@Tenant() t: TenantContext, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.get(t, id);
  }

  @Post()
  @Permissions('org:manage')
  create(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Body() dto: CreateCouponDto) {
    return this.svc.create(t, user, dto);
  }

  @Patch(':id')
  @Permissions('org:manage')
  update(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateCouponDto) {
    return this.svc.update(t, user, id, dto);
  }

  @Delete(':id')
  @Permissions('org:manage')
  remove(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.remove(t, user, id);
  }
}

@ApiTags('Admin · Coupons')
@ApiBearerAuth()
@Roles('super_admin')
@Controller('admin/coupons')
export class AdminCouponsController {
  constructor(private readonly svc: CouponsService) {}

  @Get()
  list(@Query() q: PaginationQueryDto) {
    return this.svc.list(null, q);
  }

  @Get(':id')
  get(@Param('id', ObjectIdPipe) id: string) {
    return this.svc.get(null, id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCouponDto) {
    return this.svc.create(null, user, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateCouponDto) {
    return this.svc.update(null, user, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.remove(null, user, id);
  }
}

/** Task 2.9: cart, checkout, orders, invoices, coupons. Settles payments through PaymentHooks. */
@Module({
  imports: [ProductsModule],
  controllers: [CartController, MyOrdersController, OrgOrdersController, OrgCouponsController, AdminCouponsController],
  providers: [CartService, CheckoutService, CouponsService, OrdersService],
})
export class OrdersModule {}
