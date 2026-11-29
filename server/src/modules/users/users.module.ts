import { Body, Controller, Get, Injectable, Module, Patch, Put } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsOptional, IsString, IsUrl, Length, MaxLength, ValidateNested } from 'class-validator';
import type { Model } from 'mongoose';
import type { AuthUser } from '../../common/access.js';
import { CurrentUser } from '../../common/decorators.js';
import { found } from '../../common/tenant.js';
import { M } from '../../database/models.js';
import type { User } from '../../database/models.js';
import { AdminUsersController, AdminUsersService } from './admin-users.controller.js';

export class AddressDto {
  @ApiProperty() @IsString() @Length(1, 200) line1: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) line2?: string;
  @ApiProperty() @IsString() @Length(1, 100) city: string;
  @ApiProperty() @IsString() @Length(2, 50) state: string;
  @ApiProperty() @IsString() @Length(3, 12) postalCode: string;
  @ApiPropertyOptional({ default: 'US' }) @IsOptional() @IsString() @Length(2, 2) country?: string;
}

export class UpdateProfileDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(2, 120) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsUrl({ protocols: ['https'], require_protocol: true }) avatarUrl?: string;
  @ApiPropertyOptional({ example: '1990-05-14' }) @IsOptional() @IsDateString() dateOfBirth?: string;
  @ApiPropertyOptional({ type: AddressDto }) @IsOptional() @ValidateNested() @Type(() => AddressDto) defaultAddress?: AddressDto;
}

export class CompanyProfileDto {
  @ApiProperty() @IsString() @Length(2, 160) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) taxId?: string;
  @ApiProperty({ type: AddressDto }) @ValidateNested() @Type(() => AddressDto) billingAddress: AddressDto;
}

/** Customer-submitted licence; `verifiedAt` is only ever set by staff at pickup. */
export class LicenceDto {
  @ApiProperty() @IsString() @Length(3, 40) number: string;
  @ApiProperty() @IsString() @Length(2, 50) state: string;
  @ApiProperty({ example: '2029-01-31' }) @IsDateString() expiresAt: string;
  @ApiPropertyOptional({ description: 'Cloudinary URL from /uploads/signature' })
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  documentUrl?: string;
}

const PROFILE_FIELDS = '-passwordHash -legacyId';

@Injectable()
export class UsersService {
  constructor(@InjectModel(M.User) private readonly users: Model<User>) {}

  async profile(userId: string) {
    return found(await this.users.findById(userId).select(PROFILE_FIELDS).lean(), 'User');
  }

  async update(userId: string, dto: UpdateProfileDto) {
    return found(await this.users.findByIdAndUpdate(userId, dto, { returnDocument: 'after', runValidators: true }).select(PROFILE_FIELDS).lean(), 'User');
  }

  async setCompany(userId: string, dto: CompanyProfileDto) {
    return found(
      await this.users.findByIdAndUpdate(userId, { company: dto }, { returnDocument: 'after', runValidators: true }).select(PROFILE_FIELDS).lean(),
      'User',
    );
  }

  /** Re-submitting a licence clears any previous verification. */
  async setLicence(userId: string, dto: LicenceDto) {
    const licence = {
      number: dto.number,
      state: dto.state,
      expiresAt: new Date(dto.expiresAt),
      document: dto.documentUrl ? { url: dto.documentUrl, kind: 'document' } : null,
      verifiedAt: null,
      verifiedBy: null,
    };
    return found(await this.users.findByIdAndUpdate(userId, { licence }, { returnDocument: 'after' }).select(PROFILE_FIELDS).lean(), 'User');
  }
}

@ApiTags('Me')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  constructor(private readonly users: UsersService) {}

  @Get('profile')
  profile(@CurrentUser() user: AuthUser) {
    return this.users.profile(user.id);
  }

  @Patch('profile')
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.users.update(user.id, dto);
  }

  @Put('company')
  company(@CurrentUser() user: AuthUser, @Body() dto: CompanyProfileDto) {
    return this.users.setCompany(user.id, dto);
  }

  @Put('licence')
  licence(@CurrentUser() user: AuthUser, @Body() dto: LicenceDto) {
    return this.users.setLicence(user.id, dto);
  }
}

@Module({ controllers: [MeController, AdminUsersController], providers: [UsersService, AdminUsersService], exports: [UsersService] })
export class UsersModule {}
