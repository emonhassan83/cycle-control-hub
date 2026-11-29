import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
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
import { AddressDto } from '../users/users.module.js';

const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

export class ApplyOrganizationDto {
  @ApiProperty({ example: 'Ironclad Moto Rentals' }) @IsString() @Length(2, 120) name: string;
  @ApiProperty() @Transform(lower) @IsEmail() email: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsUrl() website?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @ApiPropertyOptional({ type: AddressDto }) @IsOptional() @ValidateNested() @Type(() => AddressDto) address?: AddressDto;
  @ApiPropertyOptional({ enum: ['starter', 'pro', 'enterprise'] }) @IsOptional() @IsIn(['starter', 'pro', 'enterprise']) planCode?: string;
}

export class UpdateOrganizationDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(2, 120) name?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(lower) @IsEmail() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsUrl() website?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @ApiPropertyOptional({ type: AddressDto }) @IsOptional() @ValidateNested() @Type(() => AddressDto) address?: AddressDto;
}

class RentalRulesDto {
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(18) @Max(30) minAge?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(50) @Max(2000) mileageLimitPerDay?: number;
  @ApiPropertyOptional({ description: 'cents' }) @IsOptional() @IsInt() @Min(0) @Max(1000) overagePerMileCents?: number;
  @ApiPropertyOptional({ type: [String], example: ['09:00', '12:00'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { each: true })
  pickupTimes?: string[];
}

export class CreateBranchDto {
  @ApiProperty() @IsString() @Length(2, 120) name: string;
  @ApiProperty() @IsString() @Length(2, 80) city: string;
  @ApiProperty() @IsString() @Length(2, 40) state: string;
  @ApiProperty() @IsString() @Length(4, 200) address: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) region?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) hours?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(600) blurb?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) timezone?: string;
  @ApiPropertyOptional({ type: [Number], example: [-104.99, 39.74], description: '[lng, lat]' })
  @IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  @ArrayMaxSize(2)
  coordinates?: number[];
  @ApiPropertyOptional({ type: RentalRulesDto }) @IsOptional() @ValidateNested() @Type(() => RentalRulesDto) rentalRules?: RentalRulesDto;
}

export class UpdateBranchDto extends PartialType(CreateBranchDto) {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}

export class InviteMemberDto {
  @ApiProperty() @Transform(lower) @IsEmail() email: string;
  @ApiProperty() @IsString() @Length(2, 120) name: string;
  @ApiProperty({ enum: ['staff', 'mechanic'] }) @IsIn(['staff', 'mechanic']) role: 'staff' | 'mechanic';
  @ApiProperty({ type: [String] }) @IsArray() @ArrayMaxSize(50) @IsMongoId({ each: true }) branchIds: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) title?: string;
  @ApiPropertyOptional({ description: 'cents' }) @IsOptional() @IsInt() @Min(0) hourlyRateCents?: number;
}

export class UpdateMemberDto {
  @ApiPropertyOptional({ enum: ['staff', 'mechanic'] }) @IsOptional() @IsIn(['staff', 'mechanic']) role?: 'staff' | 'mechanic';
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(50) @IsMongoId({ each: true }) branchIds?: string[];
  @ApiPropertyOptional({ enum: ['active', 'disabled'] }) @IsOptional() @IsIn(['active', 'disabled']) status?: 'active' | 'disabled';
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) title?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) hourlyRateCents?: number;
}

export class AdminOrganizationQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ['pending', 'approved', 'suspended', 'rejected'] })
  @IsOptional()
  @IsIn(['pending', 'approved', 'suspended', 'rejected'])
  status?: string;
}

export class SetOrganizationStatusDto {
  @ApiProperty({ enum: ['approved', 'suspended', 'rejected'] }) @IsIn(['approved', 'suspended', 'rejected']) status: 'approved' | 'suspended' | 'rejected';
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) reason?: string;
  @ApiPropertyOptional({ description: 'Override commission (basis points)' }) @IsOptional() @IsInt() @Min(0) @Max(5000) commissionBps?: number;
}

export class AdminUpdateOrganizationDto {
  @ApiProperty({ nullable: true, description: 'Commission override in basis points; null returns the business to its plan rate' })
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(0)
  @Max(5000)
  commissionBps: number | null;
}
