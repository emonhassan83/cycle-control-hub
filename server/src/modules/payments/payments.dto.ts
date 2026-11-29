import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination.js';

const AUDIENCES = ['customer', 'business'] as const;
const INTERVALS = ['month', 'year'] as const;
const PAYMENT_STATUSES = ['pending', 'succeeded', 'failed', 'expired', 'refunded', 'partially_refunded'] as const;
const PURPOSES = ['order', 'booking', 'work_order', 'subscription'] as const;
const SUBSCRIPTION_STATUSES = ['incomplete', 'trialing', 'active', 'past_due', 'canceled', 'unpaid'] as const;
export const TRANSACTION_TYPES = ['rental', 'order', 'service', 'refund', 'payout'] as const;

/* ------------------------------------------------------------- payments */

export class SimulatePaymentDto {
  @ApiProperty({ enum: ['succeeded', 'expired'] }) @IsIn(['succeeded', 'expired']) outcome: 'succeeded' | 'expired';
}

export class AdminPaymentQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: PAYMENT_STATUSES }) @IsOptional() @IsIn(PAYMENT_STATUSES) status?: string;
  @ApiPropertyOptional({ enum: PURPOSES }) @IsOptional() @IsIn(PURPOSES) purpose?: string;
  @ApiPropertyOptional({ description: 'Created at or after (ISO date)' }) @IsOptional() @IsDateString() from?: string;
  @ApiPropertyOptional({ description: 'Created before (ISO date)' }) @IsOptional() @IsDateString() to?: string;
}

export class MyPaymentQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: PAYMENT_STATUSES }) @IsOptional() @IsIn(PAYMENT_STATUSES) status?: string;
}

export class AdminRefundQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ['pending', 'succeeded', 'failed'] }) @IsOptional() @IsIn(['pending', 'succeeded', 'failed']) status?: string;
}

export class WebhookEventQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ['processing', 'processed', 'failed', 'ignored'] })
  @IsOptional()
  @IsIn(['processing', 'processed', 'failed', 'ignored'])
  status?: string;
  @ApiPropertyOptional({ example: 'checkout.session.completed' }) @IsOptional() @IsString() @Matches(/^[a-z0-9_.]+$/) @MaxLength(80) type?: string;
}

export class OrgTransactionQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: TRANSACTION_TYPES }) @IsOptional() @IsIn(TRANSACTION_TYPES) type?: (typeof TRANSACTION_TYPES)[number];
}

/* -------------------------------------------------------------- billing */

export class PlanQueryDto {
  @ApiPropertyOptional({ enum: AUDIENCES }) @IsOptional() @IsIn(AUDIENCES) audience?: 'customer' | 'business';
}

export class SubscriptionCheckoutDto {
  @ApiProperty({ example: 'rider-plus' }) @IsString() @Matches(/^[a-z0-9_-]{2,40}$/) planCode: string;
  @ApiProperty({ enum: INTERVALS }) @IsIn(INTERVALS) interval: 'month' | 'year';
}

export class CreatePlanDto {
  @ApiProperty({ example: 'pro', description: 'Lowercase, unique, immutable' }) @IsString() @Matches(/^[a-z0-9_-]{2,40}$/) code: string;
  @ApiProperty({ enum: AUDIENCES }) @IsIn(AUDIENCES) audience: 'customer' | 'business';
  @ApiProperty() @IsString() @Length(2, 60) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(160) tagline?: string;
  @ApiProperty({ description: 'cents' }) @IsInt() @Min(0) @Max(10_000_000) priceMonthly: number;
  @ApiProperty({ description: 'cents' }) @IsInt() @Min(0) @Max(100_000_000) priceYearly: number;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(160, { each: true }) features?: string[];
  @ApiPropertyOptional() @IsOptional() @IsBoolean() highlighted?: boolean;
  @ApiPropertyOptional({ description: 'Business plans: commission in basis points (overrides the platform default)', nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5000)
  commissionBps?: number;
  @ApiPropertyOptional({ description: 'Customer plans: rental discount in basis points' }) @IsOptional() @IsInt() @Min(0) @Max(5000) rentalDiscountBps?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}

export class UpdatePlanDto extends PartialType(OmitType(CreatePlanDto, ['code', 'audience'] as const)) {}

export class AdminSubscriptionQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: SUBSCRIPTION_STATUSES }) @IsOptional() @IsIn(SUBSCRIPTION_STATUSES) status?: string;
  @ApiPropertyOptional({ enum: AUDIENCES }) @IsOptional() @IsIn(AUDIENCES) audience?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Matches(/^[a-z0-9_-]{2,40}$/) planCode?: string;
}
