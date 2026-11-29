import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsMongoId, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination.js';
import { CONDITIONS } from '../../database/schemas/common.js';
import { UNIT_STATUSES } from '../../database/schemas/fleet.schema.js';

type Condition = (typeof CONDITIONS)[number];
type UnitStatus = (typeof UNIT_STATUSES)[number];
type Purpose = 'rental' | 'sale' | 'both';
const PURPOSES = ['rental', 'sale', 'both'] as const;
/** Statuses a person may set by hand; the rest are driven by rentals and listings. */
export const MANUAL_STATUSES = ['available', 'maintenance', 'retired'] as const;
const LISTING_STATUSES = ['draft', 'active', 'reserved', 'sold'] as const;

const toInt = Type(() => Number);
const upper = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toUpperCase() : value);

/* ---------------------------------------------------------- inventory */

export class UnitQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsMongoId() branchId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() modelId?: string;
  @ApiPropertyOptional({ enum: UNIT_STATUSES }) @IsOptional() @IsIn(UNIT_STATUSES) status?: UnitStatus;
  @ApiPropertyOptional({ enum: PURPOSES }) @IsOptional() @IsIn(PURPOSES) purpose?: Purpose;
}

export class CreateUnitDto {
  @ApiProperty() @IsMongoId() modelId: string;
  @ApiProperty() @IsMongoId() branchId: string;
  @ApiProperty({ minLength: 11, maxLength: 17 }) @Transform(upper) @IsString() @Length(11, 17) vin: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(20) plate?: string;
  @ApiProperty({ enum: PURPOSES }) @IsIn(PURPOSES) purpose: Purpose;
  @ApiProperty({ enum: CONDITIONS }) @IsIn(CONDITIONS) condition: Condition;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) mileage?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) nextServiceAtMi?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) color?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

class UnitEditableDto {
    @ApiPropertyOptional() @IsOptional() @IsMongoId() branchId: string;
    @ApiPropertyOptional() @IsOptional() @Transform(upper) @IsString() @Length(11, 17) vin: string;
    @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(20) plate: string;
    @ApiPropertyOptional({ enum: PURPOSES }) @IsOptional() @IsIn(PURPOSES) purpose: Purpose;
    @ApiPropertyOptional({ enum: CONDITIONS }) @IsOptional() @IsIn(CONDITIONS) condition: Condition;
    @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) mileage: number;
    @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) nextServiceAtMi: number;
    @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) color: string;
    @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) notes: string;
}

/** Model and status are not editable here (status has its own endpoint). */
export class UpdateUnitDto extends PartialType(UnitEditableDto) {}

export class SetUnitStatusDto {
  @ApiProperty({ enum: MANUAL_STATUSES }) @IsIn(MANUAL_STATUSES) status: (typeof MANUAL_STATUSES)[number];
}

/* ----------------------------------------------------------- listings */

export class ListingQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsMongoId() branchId?: string;
  @ApiPropertyOptional({ enum: LISTING_STATUSES }) @IsOptional() @IsIn(LISTING_STATUSES) status?: (typeof LISTING_STATUSES)[number];
}

export class CreateListingDto {
  @ApiProperty() @IsMongoId() unitId: string;
  @ApiProperty({ description: 'cents' }) @toInt @IsInt() @Min(0) price: number;
  @ApiPropertyOptional({ description: 'cents' }) @IsOptional() @IsInt() @Min(0) msrp?: number;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(120, { each: true }) features?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(4000) description?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) media?: string;
}

class ListingEditableDto {
    @ApiPropertyOptional({ description: 'cents' }) @IsOptional() @IsInt() @Min(0) price: number;
    @ApiPropertyOptional({ description: 'cents' }) @IsOptional() @IsInt() @Min(0) msrp: number;
    @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(120, { each: true }) features: string[];
    @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(4000) description: string;
    @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) media: string;
}

export class UpdateListingDto extends PartialType(ListingEditableDto) {}

/* ------------------------------------------------------------- public */

export const SEARCH_SORT = ['price', '-price', 'listedAt', '-listedAt', 'mileage', '-mileage'] as const;

export class MarketplaceQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: CONDITIONS }) @IsOptional() @IsIn(CONDITIONS) condition?: Condition;
  @ApiPropertyOptional({ description: 'Model category' }) @IsOptional() @IsString() @MaxLength(40) category?: string;
  @ApiPropertyOptional({ description: 'Make slug' }) @IsOptional() @IsString() @MaxLength(80) make?: string;
  @ApiPropertyOptional({ description: 'cents' }) @IsOptional() @toInt @IsInt() @Min(0) minPrice?: number;
  @ApiPropertyOptional({ description: 'cents' }) @IsOptional() @toInt @IsInt() @Min(0) maxPrice?: number;
  @ApiPropertyOptional() @IsOptional() @toInt @IsInt() @Min(0) maxMileage?: number;
  @ApiPropertyOptional() @IsOptional() @toInt @IsInt() @Min(1950) @Max(2100) yearFrom?: number;
  @ApiPropertyOptional() @IsOptional() @toInt @IsInt() @Min(1950) @Max(2100) yearTo?: number;
  @ApiPropertyOptional({ description: 'Branch state' }) @IsOptional() @IsString() @MaxLength(40) state?: string;
}
