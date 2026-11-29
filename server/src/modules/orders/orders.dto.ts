import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination.js';
import { AddressDto } from '../users/users.module.js';

const upper = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toUpperCase() : value);

/* --------------------------------------------------------------- cart */

export class SetCartItemDto {
  @ApiProperty() @IsMongoId() productId: string;
  @ApiProperty({ minimum: 0, maximum: 99, description: '0 removes the line' }) @IsInt() @Min(0) @Max(99) quantity: number;
  @ApiPropertyOptional({ description: 'Defaults to the branch with the most stock' }) @IsOptional() @IsMongoId() branchId?: string;
}

export class CouponCodeDto {
  @ApiProperty() @Transform(upper) @IsString() @Length(2, 40) code: string;
}

export class CheckoutDto {
  @ApiProperty({ enum: ['ship', 'pickup'] }) @IsIn(['ship', 'pickup']) fulfilment: 'ship' | 'pickup';
  @ApiPropertyOptional({ type: AddressDto, description: 'Required for shipping' })
  @ValidateIf((o: CheckoutDto) => o.fulfilment === 'ship')
  @IsNotEmpty()
  @ValidateNested()
  @Type(() => AddressDto)
  shippingAddress?: AddressDto;
  @ApiPropertyOptional() @IsOptional() @Transform(upper) @IsString() @Length(2, 40) couponCode?: string;
}

/* ------------------------------------------------------------- orders */

export const ORDER_STATUS_VALUES = ['pending_payment', 'paid', 'processing', 'shipped', 'ready_for_pickup', 'delivered', 'cancelled', 'expired', 'refunded', 'partially_refunded'];

export class MyOrdersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ORDER_STATUS_VALUES }) @IsOptional() @IsIn(ORDER_STATUS_VALUES) status?: string;
}

export class OrgOrdersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ORDER_STATUS_VALUES }) @IsOptional() @IsIn(ORDER_STATUS_VALUES) status?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() branchId?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() from?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() to?: string;
}

class TrackingDto {
  @ApiProperty() @IsString() @Length(2, 60) carrier: string;
  @ApiProperty() @IsString() @Length(2, 80) number: string;
}

export class UpdateOrderStatusDto {
  @ApiProperty({ enum: ['processing', 'shipped', 'ready_for_pickup', 'delivered', 'cancelled'] })
  @IsIn(['processing', 'shipped', 'ready_for_pickup', 'delivered', 'cancelled'])
  status: 'processing' | 'shipped' | 'ready_for_pickup' | 'delivered' | 'cancelled';
  @ApiPropertyOptional({ type: TrackingDto, description: 'Required when shipping' }) @IsOptional() @ValidateNested() @Type(() => TrackingDto) tracking?: TrackingDto;
}

export class RefundOrderDto {
  @ApiProperty({ description: 'cents' }) @IsInt() @Min(1) amount: number;
  @ApiProperty() @IsString() @Length(2, 300) reason: string;
}

export class InvoiceQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ['order', 'booking', 'work_order', 'subscription'] }) @IsOptional() @IsIn(['order', 'booking', 'work_order', 'subscription']) source?: string;
}

/* ------------------------------------------------------------ coupons */

export class CreateCouponDto {
  @ApiProperty() @Transform(upper) @IsString() @Length(3, 40) code: string;
  @ApiProperty({ enum: ['percent', 'amount'] }) @IsIn(['percent', 'amount']) kind: 'percent' | 'amount';
  @ApiProperty({ description: 'percent: 1-100, amount: cents' }) @IsInt() @Min(1) @Max(10_000_000) value: number;
  @ApiPropertyOptional({ enum: ['all', 'products'] }) @IsOptional() @IsIn(['all', 'products']) appliesTo?: string;
  @ApiPropertyOptional({ description: 'cents' }) @IsOptional() @IsInt() @Min(0) minSubtotal?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) maxRedemptions?: number;
  @ApiPropertyOptional() @IsOptional() @IsDateString() startsAt?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() endsAt?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}

export class UpdateCouponDto extends PartialType(CreateCouponDto) {}

