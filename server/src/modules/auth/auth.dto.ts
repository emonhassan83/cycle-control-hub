import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Length, Matches, MaxLength, MinLength } from 'class-validator';

const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

/** 8–72 chars (bcrypt limit), at least one letter and one digit. */
const PASSWORD = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
const PASSWORD_MSG = 'password must be 8–72 characters and include a letter and a number';

export class RegisterDto {
  @ApiProperty({ example: 'Ava Rider' })
  @IsString()
  @Length(2, 120)
  name: string;

  @ApiProperty({ example: 'ava@example.com' })
  @Transform(lower)
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiProperty({ example: 'ride2026road' })
  @IsString()
  @Matches(PASSWORD, { message: PASSWORD_MSG })
  password: string;

  @ApiPropertyOptional({ example: '+1 303 555 0100' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;
}

export class LoginDto {
  @ApiProperty({ example: 'customer@cyclehub.test' })
  @Transform(lower)
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Password123' })
  @IsString()
  @MinLength(1)
  @MaxLength(72)
  password: string;
}

export class ForgotPasswordDto {
  @ApiProperty()
  @Transform(lower)
  @IsEmail()
  email: string;
}

export class ResetPasswordDto {
  @ApiProperty()
  @IsString()
  @Length(20, 200)
  token: string;

  @ApiProperty()
  @IsString()
  @Matches(PASSWORD, { message: PASSWORD_MSG })
  password: string;
}

export class VerifyEmailDto {
  @ApiProperty()
  @IsString()
  @Length(20, 200)
  token: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @MaxLength(72)
  currentPassword: string;

  @ApiProperty()
  @IsString()
  @Matches(PASSWORD, { message: PASSWORD_MSG })
  newPassword: string;
}
