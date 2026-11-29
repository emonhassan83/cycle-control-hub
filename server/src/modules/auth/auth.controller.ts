import { clientIp } from '../../common/throttle.js';
import { Body, Controller, ForbiddenException, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import type { AuthUser } from '../../common/access.js';
import { CurrentUser, Public } from '../../common/decorators.js';
import type { Env } from '../../config/env.js';
import { ChangePasswordDto, ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto, VerifyEmailDto } from './auth.dto.js';
import { AuthService, type ClientInfo, type Session } from './auth.service.js';

export const REFRESH_COOKIE = 'ch_rt';
const STRICT = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Public()
  @Throttle(STRICT)
  @Post('register')
  @ApiOperation({ summary: 'Create a customer account and sign in' })
  async register(@Body() dto: RegisterDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.respond(res, await this.auth.register(dto, this.client(req)));
  }

  @Public()
  @Throttle(STRICT)
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Sign in; returns an access token and sets the refresh cookie' })
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.respond(res, await this.auth.login(dto, this.client(req)));
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(200)
  @ApiCookieAuth(REFRESH_COOKIE)
  @ApiOperation({ summary: 'Rotate the refresh cookie and get a new access token' })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.assertTrustedOrigin(req);
    try {
      return this.respond(res, await this.auth.refresh(req.cookies?.[REFRESH_COOKIE], this.client(req)));
    } catch (e) {
      res.clearCookie(REFRESH_COOKIE, this.cookieOptions());
      throw e;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Revoke the current refresh token family' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.assertTrustedOrigin(req);
    await this.auth.logout(req.cookies?.[REFRESH_COOKIE]);
    res.clearCookie(REFRESH_COOKIE, this.cookieOptions());
    return { signedOut: true };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('forgot-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Email a password reset link (always succeeds)' })
  async forgot(@Body() dto: ForgotPasswordDto) {
    await this.auth.forgotPassword(dto.email);
    return { message: 'If that email has an account, a reset link is on its way.' };
  }

  @Public()
  @Throttle(STRICT)
  @Post('reset-password')
  @HttpCode(200)
  async reset(@Body() dto: ResetPasswordDto) {
    await this.auth.resetPassword(dto.token, dto.password);
    return { message: 'Password updated. Please sign in.' };
  }

  @Public()
  @Throttle(STRICT)
  @Post('verify-email')
  @HttpCode(200)
  async verify(@Body() dto: VerifyEmailDto) {
    await this.auth.verifyEmail(dto.token);
    return { verified: true };
  }

  @ApiBearerAuth()
  @Throttle(STRICT)
  @Post('change-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Change password; signs out every other session' })
  async changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto, @Res({ passthrough: true }) res: Response) {
    await this.auth.changePassword(user.id, dto);
    res.clearCookie(REFRESH_COOKIE, this.cookieOptions());
    return { message: 'Password updated. Please sign in again.' };
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Current user with organization memberships' })
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }

  /* ---------------------------------------------------------------- helpers */

  private respond(res: Response, s: Session) {
    res.cookie(REFRESH_COOKIE, s.refreshToken, { ...this.cookieOptions(), expires: s.refreshExpiresAt });
    return { accessToken: s.accessToken, user: s.user };
  }

  /** Client and API live on different domains in production, so the cookie must be SameSite=None; Secure. */
  private cookieOptions(): CookieOptions {
    const prod = this.config.get('NODE_ENV', { infer: true }) === 'production';
    return { httpOnly: true, secure: prod, sameSite: prod ? 'none' : 'lax', path: '/api/v1/auth' };
  }

  /** CSRF defence for the cookie-authenticated endpoints: a browser Origin must be on the allow-list. */
  private assertTrustedOrigin(req: Request) {
    const origin = req.headers.origin;
    if (origin && !this.config.get('CORS_ORIGINS', { infer: true }).includes(origin)) {
      throw new ForbiddenException('Untrusted origin');
    }
  }

  private client(req: Request): ClientInfo {
    return { ip: clientIp(req), userAgent: req.headers['user-agent'] };
  }
}
