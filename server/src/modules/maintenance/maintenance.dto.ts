import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDate,
  IsIn,
  IsInt,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination.js';
import { WORK_ORDER_STATUSES } from '../../database/schemas/operations.schema.js';

export class CreateServiceOfferingDto {
  @ApiProperty() @IsString() @Length(2, 120) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) @Max(200) durationHours?: number;
  @ApiProperty({ description: 'cents' }) @IsInt() @Min(0) @Max(100_000_00) priceFrom: number;
  @ApiPropertyOptional({ example: 'Every 6,000 mi' }) @IsOptional() @IsString() @MaxLength(80) interval?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}
export class UpdateServiceOfferingDto extends PartialType(CreateServiceOfferingDto) {}

export class PublicServicesQueryDto {
  @ApiPropertyOptional({ description: 'Branch slug' }) @IsOptional() @IsString() @MaxLength(120) branch?: string;
}

export class CreateServiceBookingDto {
  @ApiProperty() @IsMongoId() branchId: string;
  @ApiProperty({ type: [String] }) @IsArray() @ArrayMinSize(1) @ArrayMaxSize(10) @IsMongoId({ each: true }) serviceIds: string[];
  @ApiPropertyOptional() @IsOptional() @IsMongoId() garageVehicleId?: string;
  @ApiPropertyOptional({ description: 'Free text when no garage vehicle is chosen' }) @IsOptional() @IsString() @Length(2, 120) vehicle?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(1_000_000) mileage?: number;
  @ApiProperty() @Type(() => Date) @IsDate() preferredDate: Date;
  @ApiProperty() @IsString() @Length(2, 2000) complaint: string;
}

export class CreateWorkOrderDto {
  @ApiProperty() @IsMongoId() branchId: string;
  @ApiPropertyOptional({ description: 'Fleet job' }) @IsOptional() @IsMongoId() unitId?: string;
  @ApiPropertyOptional({ description: 'Customer job' }) @IsOptional() @IsMongoId() customerId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() garageVehicleId?: string;
  @ApiPropertyOptional({ description: 'Required for customer jobs' }) @IsOptional() @IsString() @Length(2, 120) vehicle?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(1_000_000) mileage?: number;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(10) @IsMongoId({ each: true }) serviceIds?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) complaint?: string;
  @ApiPropertyOptional({ enum: ['low', 'normal', 'high'] }) @IsOptional() @IsIn(['low', 'normal', 'high']) priority?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate() scheduledFor?: Date;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() mechanicId?: string;
}

export class ScheduleWorkOrderDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate() scheduledFor?: Date;
  @ApiPropertyOptional({ enum: ['low', 'normal', 'high'] }) @IsOptional() @IsIn(['low', 'normal', 'high']) priority?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() mechanicId?: string;
}

export class SetWorkOrderStatusDto {
  @ApiProperty({ enum: WORK_ORDER_STATUSES }) @IsIn(WORK_ORDER_STATUSES) status: (typeof WORK_ORDER_STATUSES)[number];
}

export class WorkOrderQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: WORK_ORDER_STATUSES }) @IsOptional() @IsIn(WORK_ORDER_STATUSES) status?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() branchId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() mechanicId?: string;
  @ApiPropertyOptional({ enum: ['low', 'normal', 'high'] }) @IsOptional() @IsIn(['low', 'normal', 'high']) priority?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate() from?: Date;
  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate() to?: Date;
}

export class ServiceHistoryQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsMongoId() unitId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() customerId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(32) vin?: string;
}

export class AddNoteDto {
  @ApiProperty() @IsString() @Length(1, 2000) text: string;
}

class ChecklistItemDto {
  @ApiProperty() @IsString() @Length(1, 120) label: string;
  @ApiProperty({ enum: ['pass', 'attention', 'fail', 'pending'] }) @IsIn(['pass', 'attention', 'fail', 'pending']) result: string;
}
export class SetChecklistDto {
  @ApiProperty({ type: [ChecklistItemDto] })
  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => ChecklistItemDto)
  items: ChecklistItemDto[];
}

export class SetLaborDto {
  @ApiProperty() @Type(() => Number) @IsNumber() @Min(0) @Max(500) laborHours: number;
}

export class AddPhotoDto {
  @ApiProperty() @IsUrl({ protocols: ['https'], require_protocol: true }) url: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) publicId?: string;
}

export class AddPartDto {
  @ApiProperty() @IsMongoId() productId: string;
  @ApiProperty() @IsInt() @Min(1) @Max(1000) quantity: number;
}
