import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsMongoId, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination.js';

export const REVIEW_TARGETS = ['product', 'model', 'branch', 'experience'] as const;
export type ReviewTarget = (typeof REVIEW_TARGETS)[number];

/* -------------------------------------------------------------- Reviews */

export class ReviewTargetQueryDto {
  @ApiProperty({ enum: REVIEW_TARGETS }) @IsIn(REVIEW_TARGETS) targetType: ReviewTarget;
  @ApiProperty() @IsMongoId() targetId: string;
}

export class ReviewListQueryDto extends PaginationQueryDto {
  @ApiProperty({ enum: REVIEW_TARGETS }) @IsIn(REVIEW_TARGETS) targetType: ReviewTarget;
  @ApiProperty() @IsMongoId() targetId: string;
  @ApiPropertyOptional({ enum: ['newest', 'highest', 'lowest'], default: 'newest' })
  @IsOptional()
  @IsIn(['newest', 'highest', 'lowest'])
  order: 'newest' | 'highest' | 'lowest' = 'newest';
}

export class CreateReviewDto extends ReviewTargetQueryDto {
  @ApiProperty({ minimum: 1, maximum: 5 }) @Type(() => Number) @IsInt() @Min(1) @Max(5) rating: number;
  @ApiProperty() @IsString() @MaxLength(120) title: string;
  @ApiProperty() @IsString() @MaxLength(4000) body: string;
  @ApiPropertyOptional({ description: 'What the reviewer rode or bought, e.g. "Ducati Multistrada V4 S"' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  ride?: string;
}

export class UpdateReviewDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 5 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(5) rating?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) title?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(4000) body?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) ride?: string;
}

export class OrgReviewResponseDto {
  @ApiProperty() @IsString() @Length(1, 2000) text: string;
}

export class AdminReviewQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ['published', 'hidden', 'flagged'] })
  @IsOptional()
  @IsIn(['published', 'hidden', 'flagged'])
  status?: 'published' | 'hidden' | 'flagged';
}

export class ModerateReviewDto {
  @ApiProperty({ enum: ['published', 'hidden', 'flagged'] }) @IsIn(['published', 'hidden', 'flagged']) status: 'published' | 'hidden' | 'flagged';
}

/* ------------------------------------------------------------- Wishlist */

export class AddWishlistDto {
  @ApiProperty({ enum: ['product', 'listing', 'model'] }) @IsIn(['product', 'listing', 'model']) kind: 'product' | 'listing' | 'model';
  @ApiProperty() @IsMongoId() refId: string;
  @ApiPropertyOptional({ description: 'Price-drop alert threshold in cents (null clears it)', nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  alertBelow?: number | null;
}

export class UpdateWishlistDto {
  @ApiProperty({ description: 'Price-drop alert threshold in cents; null clears it', nullable: true })
  @Transform(({ value }: { value: unknown }) => (value === null ? null : Number(value)))
  @IsOptional()
  @IsInt()
  @Min(1)
  alertBelow: number | null;
}

/* --------------------------------------------------------------- Garage */

export class CreateGarageVehicleDto {
  @ApiProperty() @IsString() @MaxLength(60) nickname: string;
  @ApiProperty({ example: 'ducati' }) @IsString() @Length(1, 60) makeSlug: string;
  @ApiProperty({ example: 'Ducati' }) @IsString() @Length(1, 60) make: string;
  @ApiProperty({ example: 'Multistrada V4 S' }) @IsString() @Length(1, 80) model: string;
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1950) @Max(2100) year: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(11, 20) vin?: string;
  @ApiProperty({ description: 'Odometer, miles' }) @Type(() => Number) @IsInt() @Min(0) mileage: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) nextServiceDueMi?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isPrimary?: boolean;
}

export class UpdateGarageVehicleDto extends PartialType(CreateGarageVehicleDto) {}

/* -------------------------------------------------------- Notifications */

export class NotificationQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Only unread notifications' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => value === true || value === 'true')
  @IsBoolean()
  unread?: boolean;
}
