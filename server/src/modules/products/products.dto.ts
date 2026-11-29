import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination.js';

const toBool = ({ value }: { value: unknown }) => (value === 'true' || value === true ? true : value === 'false' || value === false ? false : value);
const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

/* ------------------------------------------------------------- public */

export const PRODUCT_SORTS = ['price', '-price', 'rating', 'newest'] as const;

export class ProductQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Category slug' }) @IsOptional() @IsString() category?: string;
  @ApiPropertyOptional({ description: 'Brand slug' }) @IsOptional() @IsString() brand?: string;
  @ApiPropertyOptional({ enum: ['parts', 'gear', 'accessories'] }) @IsOptional() @IsIn(['parts', 'gear', 'accessories']) group?: string;
  @ApiPropertyOptional({ enum: ['oem', 'aftermarket'] }) @IsOptional() @IsIn(['oem', 'aftermarket']) origin?: string;
  @ApiPropertyOptional({ description: 'cents' }) @IsOptional() @Type(() => Number) @IsInt() @Min(0) minPrice?: number;
  @ApiPropertyOptional({ description: 'cents' }) @IsOptional() @Type(() => Number) @IsInt() @Min(0) maxPrice?: number;
  @ApiPropertyOptional({ description: 'Make slug (with model and year)' }) @IsOptional() @Transform(lower) @IsString() make?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) model?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1900) @Max(2100) year?: number;
  @ApiPropertyOptional({ default: true, description: 'With a vehicle: false keeps non-fitting products in the list (they get fits=false)' })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  fitsOnly?: boolean;
  @ApiPropertyOptional() @IsOptional() @Transform(toBool) @IsBoolean() inStock?: boolean;
}

export class FitsQueryDto {
  @ApiProperty() @Transform(lower) @IsString() @IsNotEmpty() make: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(80) model: string;
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1900) @Max(2100) year: number;
}

/* ---------------------------------------------------------------- org */

export class FitmentDto {
  @ApiProperty() @Transform(lower) @IsString() @IsNotEmpty() makeSlug: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(80) model: string;
  @ApiProperty() @IsInt() @Min(1900) @Max(2100) yearFrom: number;
  @ApiProperty() @IsInt() @Min(1900) @Max(2100) yearTo: number;
}

export class CreateProductDto {
  @ApiProperty() @IsString() @Length(1, 60) sku: string;
  @ApiProperty() @IsString() @Length(2, 160) name: string;
  @ApiProperty() @IsMongoId() brandId: string;
  @ApiProperty() @IsMongoId() categoryId: string;
  @ApiPropertyOptional({ enum: ['oem', 'aftermarket'] }) @IsOptional() @IsIn(['oem', 'aftermarket']) origin?: string;
  @ApiProperty({ description: 'cents' }) @IsInt() @Min(0) price: number;
  @ApiPropertyOptional({ description: 'cents' }) @IsOptional() @IsInt() @Min(0) compareAtPrice?: number;
  @ApiPropertyOptional({ description: 'cents' }) @IsOptional() @IsInt() @Min(0) cost?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @ApiPropertyOptional({ type: 'object', additionalProperties: { type: 'string' } }) @IsOptional() @IsObject() specs?: Record<string, string>;
  @ApiPropertyOptional({ enum: ['new', 'deal', 'best_seller', 'exclusive'], isArray: true })
  @IsOptional()
  @IsArray()
  @IsIn(['new', 'deal', 'best_seller', 'exclusive'], { each: true })
  badges?: string[];
  @ApiPropertyOptional() @IsOptional() @IsBoolean() universal?: boolean;
  @ApiPropertyOptional({ type: [FitmentDto] }) @IsOptional() @IsArray() @ArrayMaxSize(200) @ValidateNested({ each: true }) @Type(() => FitmentDto) fitment?: FitmentDto[];
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) media?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) weightGrams?: number;
  @ApiPropertyOptional({ enum: ['draft', 'active', 'archived'] }) @IsOptional() @IsIn(['draft', 'active', 'archived']) status?: string;
}

export class UpdateProductDto extends PartialType(CreateProductDto) {}

export class OrgProductQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ['draft', 'active', 'archived'] }) @IsOptional() @IsIn(['draft', 'active', 'archived']) status?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() categoryId?: string;
}

/* -------------------------------------------------------------- stock */

export class StockQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsMongoId() branchId?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(toBool) @IsBoolean() low?: boolean;
}

export class AdjustStockDto {
  @ApiProperty() @IsMongoId() productId: string;
  @ApiProperty() @IsMongoId() branchId: string;
  @ApiProperty({ description: 'Non-zero integer; negative removes stock' }) @IsInt() @Min(-100000) @Max(100000) delta: number;
  @ApiProperty() @IsString() @Length(2, 200) reason: string;
}

export class UpdateStockLevelDto {
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(100000) reorderPoint?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) bin?: string;
}

export class MovementQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsMongoId() productId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() branchId?: string;
}

/* ---------------------------------------------------------- suppliers */

export class CreateSupplierDto {
  @ApiProperty() @IsString() @Length(2, 120) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) contact?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(lower) @IsString() @MaxLength(200) email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(365) leadTimeDays?: number;
}

export class UpdateSupplierDto extends PartialType(CreateSupplierDto) {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}

export class PurchaseOrderLineDto {
  @ApiProperty() @IsMongoId() productId: string;
  @ApiProperty() @IsInt() @Min(1) @Max(100000) quantity: number;
  @ApiProperty({ description: 'cents' }) @IsInt() @Min(0) unitCost: number;
}

export class CreatePurchaseOrderDto {
  @ApiProperty() @IsMongoId() supplierId: string;
  @ApiProperty() @IsMongoId() branchId: string;
  @ApiProperty({ type: [PurchaseOrderLineDto] }) @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => PurchaseOrderLineDto) lines: PurchaseOrderLineDto[];
  @ApiPropertyOptional() @IsOptional() @IsDateString() expectedAt?: string;
}

export class ReceiveLineDto {
  @ApiProperty() @IsMongoId() productId: string;
  @ApiProperty() @IsInt() @Min(1) quantity: number;
}

export class ReceivePurchaseOrderDto {
  @ApiProperty({ type: [ReceiveLineDto] }) @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => ReceiveLineDto) lines: ReceiveLineDto[];
}

export class PurchaseOrderQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ['draft', 'ordered', 'partially_received', 'received', 'cancelled'] })
  @IsOptional()
  @IsIn(['draft', 'ordered', 'partially_received', 'received', 'cancelled'])
  status?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() supplierId?: string;
}
