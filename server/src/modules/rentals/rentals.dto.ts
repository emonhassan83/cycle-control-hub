import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  Equals,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination.js';
import { CATEGORIES, INSURANCE_TIERS } from '../../database/schemas/common.js';
import { BOOKING_STATUSES } from '../../database/schemas/fleet.schema.js';
import { DAY_RE } from './pricing.js';

const DAY = { example: '2026-12-05', description: 'UTC calendar day YYYY-MM-DD' };
const MMDD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const CODE = /^[a-z0-9][a-z0-9_-]{1,39}$/;
const toBool = ({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value);
const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

/* ---------------------------------------------------------------- rates */

class SeasonalWindowDto {
  @ApiProperty({ example: '06-01', description: 'MM-DD, inclusive' }) @Matches(MMDD) from: string;
  @ApiProperty({ example: '08-31', description: 'MM-DD, inclusive; may wrap the new year' }) @Matches(MMDD) to: string;
  @ApiProperty({ example: 1.2 }) @IsNumber({ maxDecimalPlaces: 3 }) @Min(0.5) @Max(3) multiplier: number;
}

export class CreateRentalRateDto {
  @ApiProperty() @IsMongoId() branchId: string;
  @ApiProperty() @IsMongoId() modelId: string;
  @ApiProperty({ description: 'cents' }) @IsInt() @Min(0) @Max(10_000_000) dailyRate: number;
  @ApiProperty({ description: 'cents' }) @IsInt() @Min(0) @Max(10_000_000) weeklyRate: number;
  @ApiProperty({ description: 'cents' }) @IsInt() @Min(0) @Max(10_000_000) deposit: number;
  @ApiPropertyOptional({ description: 'Defaults to the branch rental rules' }) @IsOptional() @IsInt() @Min(0) @Max(5000) mileageLimitPerDay?: number;
  @ApiPropertyOptional({ description: 'cents; defaults to the branch rental rules' }) @IsOptional() @IsInt() @Min(0) @Max(10_000) overagePerMile?: number;
  @ApiPropertyOptional({ description: 'Defaults to the branch rental rules' }) @IsOptional() @IsInt() @Min(18) @Max(99) minAge?: number;
  @ApiPropertyOptional({ type: [SeasonalWindowDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => SeasonalWindowDto)
  seasonal?: SeasonalWindowDto[];
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}

export class UpdateRentalRateDto extends PartialType(OmitType(CreateRentalRateDto, ['branchId', 'modelId'] as const)) {}

export class RentalRateQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsMongoId() branchId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() modelId?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(toBool) @IsBoolean() active?: boolean;
}

/* --------------------------------------------------------------- extras */

export class CreateRentalExtraDto {
  @ApiProperty({ enum: ['addon', 'insurance'] }) @IsIn(['addon', 'insurance']) kind: 'addon' | 'insurance';
  @ApiPropertyOptional({ example: 'gps', description: 'Required for add-ons; insurance uses its tier as the code' })
  @ValidateIf((o: CreateRentalExtraDto) => o.kind === 'addon')
  @Transform(lower)
  @Matches(CODE, { message: 'code must be 2-40 lowercase letters, digits, - or _' })
  code?: string;
  @ApiPropertyOptional({ enum: INSURANCE_TIERS, description: 'Required for insurance' })
  @ValidateIf((o: CreateRentalExtraDto) => o.kind === 'insurance')
  @IsIn(INSURANCE_TIERS)
  tier?: (typeof INSURANCE_TIERS)[number];
  @ApiProperty() @IsString() @Length(2, 80) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) description?: string;
  @ApiProperty({ description: 'cents' }) @IsInt() @Min(0) @Max(1_000_000) pricePerDay: number;
  @ApiPropertyOptional({ description: 'cents (insurance)' }) @IsOptional() @IsInt() @Min(0) deductible?: number;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(120, { each: true }) coverage?: string[];
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}

export class UpdateRentalExtraDto extends PartialType(OmitType(CreateRentalExtraDto, ['kind', 'code', 'tier'] as const)) {}

export class RentalExtraQueryDto {
  @ApiPropertyOptional({ enum: ['addon', 'insurance'] }) @IsOptional() @IsIn(['addon', 'insurance']) kind?: 'addon' | 'insurance';
}

/* --------------------------------------------------------------- public */

export class RentalSearchQueryDto {
  @ApiPropertyOptional({ description: 'Branch slug' }) @IsOptional() @Transform(lower) @IsString() @MaxLength(100) location?: string;
  @ApiPropertyOptional(DAY) @IsOptional() @Matches(DAY_RE) start?: string;
  @ApiPropertyOptional(DAY) @IsOptional() @Matches(DAY_RE) end?: string;
  @ApiPropertyOptional({ enum: CATEGORIES }) @IsOptional() @IsIn(CATEGORIES) category?: string;
  @ApiPropertyOptional({ description: 'Make slug' }) @IsOptional() @Transform(lower) @IsString() @MaxLength(80) make?: string;
}

export class AvailabilityQueryDto {
  @ApiProperty(DAY) @Matches(DAY_RE) from: string;
  @ApiProperty({ ...DAY, description: 'Inclusive; at most 92 days after `from`' }) @Matches(DAY_RE) to: string;
}

export class QuoteDto {
  @ApiProperty({ description: 'Rental rate (offer) id' }) @IsMongoId() rateId: string;
  @ApiProperty(DAY) @Matches(DAY_RE) start: string;
  @ApiProperty({ ...DAY, description: 'Return day (exclusive): days charged = nights' }) @Matches(DAY_RE) end: string;
  @ApiPropertyOptional({ enum: INSURANCE_TIERS, default: 'basic' }) @IsOptional() @IsIn(INSURANCE_TIERS) insurance?: (typeof INSURANCE_TIERS)[number];
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(20) @Matches(CODE, { each: true }) addOnCodes?: string[];
}

/* ------------------------------------------------------------- customer */

export class CreateBookingDto extends OmitType(QuoteDto, ['insurance'] as const) {
  @ApiProperty({ example: '09:00', description: 'One of the branch pickup times' }) @Matches(TIME) pickupTime: string;
  @ApiProperty({ enum: INSURANCE_TIERS }) @IsIn(INSURANCE_TIERS) insurance: (typeof INSURANCE_TIERS)[number];
  @ApiProperty({ example: true, description: 'Must accept the rental agreement' }) @Equals(true, { message: 'You must accept the rental agreement' }) acceptAgreement: true;
}

export class BookingQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: BOOKING_STATUSES }) @IsOptional() @IsIn(BOOKING_STATUSES) status?: string;
}

/* ---------------------------------------------------------------- staff */

export class OrgBookingQueryDto extends BookingQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsMongoId() branchId?: string;
  @ApiPropertyOptional({ ...DAY, description: 'Bookings overlapping [from, to]' }) @IsOptional() @Matches(DAY_RE) from?: string;
  @ApiPropertyOptional(DAY) @IsOptional() @Matches(DAY_RE) to?: string;
}

export class UpdateBookingDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) notes?: string;
  @ApiPropertyOptional({ description: 'Reassign to another unit of the same model at the same branch' }) @IsOptional() @IsMongoId() unitId?: string;
}

class ChecklistItemDto {
  @ApiProperty() @IsString() @Length(1, 120) label: string;
  @ApiProperty({ enum: ['pass', 'attention', 'fail', 'pending'] }) @IsIn(['pass', 'attention', 'fail', 'pending']) result: 'pass' | 'attention' | 'fail' | 'pending';
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) note?: string;
}

class AssetDto {
  @ApiProperty() @IsUrl() url: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) publicId?: string;
}

class InspectionDto {
  @ApiProperty() @IsInt() @Min(0) @Max(2_000_000) odometer: number;
  @ApiProperty() @IsInt() @Min(0) @Max(100) fuelPercent: number;
  @ApiPropertyOptional({ type: [ChecklistItemDto] }) @IsOptional() @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => ChecklistItemDto) checklist?: ChecklistItemDto[];
  @ApiPropertyOptional({ type: [AssetDto] }) @IsOptional() @IsArray() @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => AssetDto) photos?: AssetDto[];
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}

export class CheckoutBookingDto extends InspectionDto {
  @ApiProperty({ example: true, description: 'Staff confirm the rider’s motorcycle licence was checked' })
  @Equals(true, { message: 'The licence must be verified before handover' })
  licenseVerified: true;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) licenceNumber?: string;
}

export class ReturnBookingDto extends InspectionDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) damageNotes?: string;
  @ApiPropertyOptional({ description: 'cents', default: 0 }) @IsOptional() @IsInt() @Min(0) @Max(10_000_000) damageCharge?: number;
}

export class CancelBookingDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) reason?: string;
  @ApiPropertyOptional({ description: 'cents; refunds part or all of the rental payment' }) @IsOptional() @IsInt() @Min(1) refundAmount?: number;
}
