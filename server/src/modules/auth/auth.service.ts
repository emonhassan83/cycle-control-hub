import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Model } from 'mongoose';
import type { Role } from '../../common/access.js';
import type { Env } from '../../config/env.js';
import { M } from '../../database/models.js';
import type { AuthToken, Membership, RefreshToken, User } from '../../database/models.js';
import { MailService } from '../core/core.module.js';
import type { ChangePasswordDto, LoginDto, RegisterDto } from './auth.dto.js';

export const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');
const randomToken = () => randomBytes(32).toString('base64url');

/** Window in which re-presenting a just-rotated refresh token is treated as a parallel request. */
const REFRESH_REUSE_GRACE_MS = 15_000;

export interface ClientInfo {
  ip?: string;
  userAgent?: string;
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: Record<string, unknown>;
}

/** Compared against when the email is unknown, so login timing doesn't reveal accounts. */
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser', 10);

@Injectable()
export class AuthService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
    private readonly mail: MailService,
    @InjectModel(M.User) private readonly users: Model<User>,
    @InjectModel(M.RefreshToken) private readonly refreshTokens: Model<RefreshToken>,
    @InjectModel(M.AuthToken) private readonly authTokens: Model<AuthToken>,
    @InjectModel(M.Membership) private readonly memberships: Model<Membership>,
  ) {}

  hashPassword(plain: string) {
    return bcrypt.hash(plain, this.config.get('BCRYPT_SALT_ROUNDS', { infer: true }));
  }

  async register(dto: RegisterDto, client: ClientInfo): Promise<Session> {
    if (await this.users.exists({ email: dto.email })) throw new ConflictException('An account with this email already exists');
    const user = await this.users.create({
      name: dto.name.trim(),
      email: dto.email,
      phone: dto.phone,
      passwordHash: await this.hashPassword(dto.password),
      role: 'customer',
    });
    await this.sendVerification(String(user._id), user.email);
    return this.issueSession(String(user._id), user.role as Role, client);
  }

  async login(dto: LoginDto, client: ClientInfo): Promise<Session> {
    const user = await this.users.findOne({ email: dto.email }).select('+passwordHash role status').lean();
    const ok = await bcrypt.compare(dto.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new UnauthorizedException('Invalid email or password');
    if (user.status === 'blocked') throw new UnauthorizedException('This account is blocked');
    if (user.status === 'invited') throw new UnauthorizedException('Finish setting up your account from the invite email');
    await this.users.updateOne({ _id: user._id }, { lastActiveAt: new Date() });
    return this.issueSession(String(user._id), user.role as Role, client);
  }

  /**
   * Rotates a refresh token. Presenting a token that was already rotated means it leaked:
   * the whole token family is revoked and the caller must sign in again.
   */
  async refresh(raw: string | undefined, client: ClientInfo): Promise<Session> {
    if (!raw) throw new UnauthorizedException('Missing refresh token');
    const token = await this.refreshTokens.findOne({ tokenHash: sha256(raw) }).lean();
    if (!token || token.expiresAt < new Date()) throw new UnauthorizedException('Invalid refresh token');
    if (token.revokedAt) throw new UnauthorizedException('Invalid refresh token');
    if (token.usedAt) {
      // Parallel requests from one browser (page + prefetches) can present the same token within
      // moments of each other; that is not theft. Outside the grace window it is reuse.
      if (Date.now() - token.usedAt.getTime() > REFRESH_REUSE_GRACE_MS) {
        await this.refreshTokens.updateMany({ family: token.family, revokedAt: null }, { revokedAt: new Date() });
        throw new UnauthorizedException('Refresh token reuse detected; please sign in again');
      }
    } else {
      // Claim the token atomically; a parallel claim that loses falls into the grace path above next time.
      await this.refreshTokens.updateOne({ _id: token._id, usedAt: null, revokedAt: null }, { usedAt: new Date() });
    }

    const user = await this.users.findById(token.userId).select('role status').lean();
    if (!user || user.status === 'blocked') throw new UnauthorizedException('Session is no longer valid');
    return this.issueSession(String(user._id), user.role as Role, client, token.family);
  }

  async logout(raw: string | undefined) {
    if (!raw) return;
    const token = await this.refreshTokens.findOne({ tokenHash: sha256(raw) }).select('family').lean();
    if (token) await this.refreshTokens.updateMany({ family: token.family, revokedAt: null }, { revokedAt: new Date() });
  }

  /** Always succeeds so the endpoint can't be used to discover accounts. */
  async forgotPassword(email: string) {
    const user = await this.users.findOne({ email, status: { $ne: 'blocked' } }).select('email name').lean();
    if (!user) return;
    const token = await this.createAuthToken(String(user._id), 'password_reset', 30 * 60_000);
    const link = `${this.config.get('APP_URL', { infer: true })}/reset-password?token=${token}`;
    await this.mail.send({
      to: user.email,
      subject: 'Reset your CycleHub password',
      text: `Hi ${user.name},\n\nReset your password within 30 minutes: ${link}\n\nIf you didn't ask for this, ignore this email.`,
    });
  }

  async resetPassword(rawToken: string, password: string) {
    const userId = await this.consumeAuthToken(rawToken, 'password_reset');
    await this.setPassword(userId, password);
  }

  async verifyEmail(rawToken: string) {
    const userId = await this.consumeAuthToken(rawToken, 'email_verify');
    await this.users.updateOne({ _id: userId, emailVerifiedAt: null }, { emailVerifiedAt: new Date() });
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.users.findById(userId).select('+passwordHash').lean();
    if (!user || !(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      throw new BadRequestException('Current password is incorrect');
    }
    await this.setPassword(userId, dto.newPassword);
  }

  /** Session payload for the client (`SessionUser` shape plus memberships). */
  async me(userId: string) {
    const user = await this.users.findById(userId).lean();
    if (!user) throw new UnauthorizedException('Session is no longer valid');
    const memberships = await this.memberships
      .find({ userId, status: 'active' })
      .select('organizationId role branchIds')
      .populate('organizationId', 'name slug status')
      .lean();
    return { ...user, memberships };
  }

  /* -------------------------------------------------------------- internals */

  /** Invited staff/mechanics choose their password through a 7-day setup link. */
  async sendInvite(userId: string, email: string, name: string, organizationName: string) {
    const token = await this.createAuthToken(userId, 'password_reset', 7 * 86_400_000);
    const link = `${this.config.get('APP_URL', { infer: true })}/reset-password?token=${token}&invite=1`;
    await this.mail.send({
      to: email,
      subject: `You've been added to ${organizationName} on CycleHub`,
      text: `Hi ${name},\n\n${organizationName} added you to their team on CycleHub. Set your password to get started: ${link}\n\nThis link expires in 7 days.`,
    });
  }

  private async setPassword(userId: string, password: string) {
    await this.users.updateOne({ _id: userId }, { passwordHash: await this.hashPassword(password), passwordChangedAt: new Date() });
    // Choosing a password through an invite link activates the account.
    await this.users.updateOne({ _id: userId, status: 'invited' }, { status: 'active', emailVerifiedAt: new Date() });
    // Every existing session ends when the password changes.
    await this.refreshTokens.updateMany({ userId, revokedAt: null }, { revokedAt: new Date() });
  }

  private async sendVerification(userId: string, email: string) {
    const token = await this.createAuthToken(userId, 'email_verify', 48 * 3600_000);
    const link = `${this.config.get('APP_URL', { infer: true })}/verify-email?token=${token}`;
    await this.mail.send({ to: email, subject: 'Confirm your CycleHub email', text: `Confirm your email address: ${link}` });
  }

  private async createAuthToken(userId: string, purpose: AuthToken['purpose'], ttlMs: number) {
    const raw = randomToken();
    await this.authTokens.create({ userId, purpose, tokenHash: sha256(raw), expiresAt: new Date(Date.now() + ttlMs) });
    return raw;
  }

  private async consumeAuthToken(raw: string, purpose: AuthToken['purpose']): Promise<string> {
    const token = await this.authTokens.findOneAndUpdate(
      { tokenHash: sha256(raw), purpose, usedAt: null, expiresAt: { $gt: new Date() } },
      { usedAt: new Date() },
    );
    if (!token) throw new BadRequestException('This link is invalid or has expired');
    return String(token.userId);
  }

  private async issueSession(userId: string, role: Role, client: ClientInfo, family: string = randomUUID()): Promise<Session> {
    const accessToken = await this.jwt.signAsync({ sub: userId, role });
    const refreshToken = randomToken();
    const refreshExpiresAt = new Date(Date.now() + this.config.get('REFRESH_TOKEN_TTL_DAYS', { infer: true }) * 86_400_000);
    await this.refreshTokens.create({
      userId,
      family,
      tokenHash: sha256(refreshToken),
      expiresAt: refreshExpiresAt,
      ip: client.ip,
      userAgent: client.userAgent?.slice(0, 300),
    });
    return { accessToken, refreshToken, refreshExpiresAt, user: await this.me(userId) };
  }
}
