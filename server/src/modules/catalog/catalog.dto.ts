import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination.js';
import { CATEGORIES } from '../../database/schemas/common.js';

const toInt = Type(() => Number);
type Category = (typeof CATEGORIES)[number];
const DIFFICULTIES = ['easy', 'moderate', 'challenging'] as const;
const GROUPS = ['parts', 'gear', 'accessories'] as const;
type Group = (typeof GROUPS)[number];
type Difficulty = (typeof DIFFICULTIES)[number];
const toBool = ({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value);

/* ------------------------------------------------------------- public */

export class ModelQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: CATEGORIES }) @IsOptional() @IsIn(CATEGORIES) category?: Category;
  @ApiPropertyOptional({ description: 'Make slug' }) @IsOptional() @IsString() @MaxLength(80) make?: string;
  @ApiPropertyOptional() @IsOptional() @toInt @IsInt() @Min(1950) @Max(2100) year?: number;
}

export class CategoryQueryDto {
  @ApiPropertyOptional({ enum: GROUPS }) @IsOptional() @IsIn(GROUPS) group?: Group;
}

export class ExperienceQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) region?: string;
  @ApiPropertyOptional({ enum: DIFFICULTIES }) @IsOptional() @IsIn(DIFFICULTIES) difficulty?: Difficulty;
}

export class AdminModelQueryDto extends ModelQueryDto {
  @ApiPropertyOptional() @IsOptional() @Transform(toBool) @IsBoolean() active?: boolean;
}

/* -------------------------------------------------------------- admin */

export class MakeDto {
  @ApiProperty() @IsString() @Length(1, 80) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) country?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}
export class UpdateMakeDto extends PartialType(MakeDto) {}

export class SpecsDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) engine?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) displacementCc?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) powerHp?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) torqueNm?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) wetWeightKg?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) seatHeightMm?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) fuelCapacityL?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) transmission?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() abs?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() cruiseControl?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) riderModes?: number;
}

export class CreateModelDto {
  @ApiProperty() @IsMongoId() makeId: string;
  @ApiProperty({ example: 'Africa Twin' }) @IsString() @Length(1, 80) model: string;
  @ApiProperty() @IsInt() @Min(1950) @Max(2100) year: number;
  @ApiProperty({ enum: CATEGORIES }) @IsIn(CATEGORIES) category: Category;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) tagline?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(4000) description?: string;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) highlights?: string[];
  @ApiPropertyOptional({ type: SpecsDto }) @IsOptional() @ValidateNested() @Type(() => SpecsDto) specs?: SpecsDto;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) color?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) media?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}
export class UpdateModelDto extends PartialType(CreateModelDto) {}

export class CategoryDto {
  @ApiProperty() @IsString() @Length(1, 80) name: string;
  @ApiProperty({ enum: GROUPS }) @IsIn(GROUPS) group: Group;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) icon?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() sort?: number;
}
export class UpdateCategoryDto extends PartialType(CategoryDto) {}

export class BrandDto {
  @ApiProperty() @IsString() @Length(1, 80) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) tagline?: string;
}
export class UpdateBrandDto extends PartialType(BrandDto) {}

/* ---------------------------------------------------------------- org */

export class CreateExperienceDto {
  @ApiProperty() @IsString() @Length(2, 120) name: string;
  @ApiProperty() @IsMongoId() startBranchId: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) region?: string;
  @ApiProperty() @IsInt() @Min(1) @Max(60) days: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) distanceMi?: number;
  @ApiPropertyOptional({ enum: DIFFICULTIES }) @IsOptional() @IsIn(DIFFICULTIES) difficulty?: Difficulty;
  @ApiProperty({ description: 'cents' }) @IsInt() @Min(0) priceFrom: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) summary?: string;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) highlights?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) media?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}
export class UpdateExperienceDto extends PartialType(CreateExperienceDto) {}
