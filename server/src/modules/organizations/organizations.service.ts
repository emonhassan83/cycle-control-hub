import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'node:crypto';
import { Types, type Connection, type Model } from 'mongoose';
import { MEMBERSHIP_TO_ROLE, type AuthUser, type TenantContext } from '../../common/access.js';
import { Paginated } from '../../common/http.js';
import { paginate } from '../../common/pagination.js';
import { found, scope } from '../../common/tenant.js';
import { uniqueSlug } from '../../common/text.js';
import { M } from '../../database/models.js';
import type { Branch, InventoryUnit, Membership, Organization, User } from '../../database/models.js';
import { AuthService } from '../auth/auth.service.js';
import { AuditService, MailService } from '../core/core.module.js';
import type {
  AdminOrganizationQueryDto,
  ApplyOrganizationDto,
  CreateBranchDto,
  InviteMemberDto,
  AdminUpdateOrganizationDto,
  SetOrganizationStatusDto,
  UpdateBranchDto,
  UpdateMemberDto,
  UpdateOrganizationDto,
} from './organizations.dto.js';

const PUBLIC_BRANCH_FIELDS = 'organizationId name slug city state region address phone hours blurb media location timezone rentalRules';

@Injectable()
export class OrganizationsService {
  constructor(
    @InjectConnection() private readonly conn: Connection,
    @InjectModel(M.Organization) private readonly orgs: Model<Organization>,
    @InjectModel(M.Branch) private readonly branches: Model<Branch>,
    @InjectModel(M.Membership) private readonly memberships: Model<Membership>,
    @InjectModel(M.User) private readonly users: Model<User>,
    @InjectModel(M.InventoryUnit) private readonly units: Model<InventoryUnit>,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  /* ------------------------------------------------------- organization */

  /** A signed-in user applies to list their business. The org stays `pending` until a super admin approves it. */
  async apply(user: AuthUser, dto: ApplyOrganizationDto) {
    if (user.role === 'super_admin') throw new ForbiddenException('Platform admins cannot own a business');
    if (await this.memberships.exists({ userId: user.id, status: { $ne: 'disabled' } })) {
      throw new ConflictException('You already belong to a business');
    }
    const slug = await uniqueSlug(this.orgs, dto.name);
    const org = await this.conn.transaction(async (session) => {
      const [created] = await this.orgs.create([{ ...dto, slug, ownerId: user.id, status: 'pending' }], { session });
      await this.memberships.create([{ organizationId: created!._id, userId: user.id, role: 'owner', branchIds: [] }], { session });
      await this.users.updateOne({ _id: user.id }, { role: 'business_owner' }, { session });
      return created!;
    });
    await this.audit.log({ actor: user, organizationId: String(org._id), action: 'organization.apply', entity: 'Organization', entityId: String(org._id) });
    return org.toObject();
  }

  async mine(t: TenantContext) {
    return found(await this.orgs.findById(t.organizationId).lean(), 'Organization');
  }

  async update(t: TenantContext, user: AuthUser, dto: UpdateOrganizationDto) {
    const org = found(await this.orgs.findByIdAndUpdate(t.organizationId, dto, { returnDocument: 'after', runValidators: true }).lean(), 'Organization');
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'organization.update', entity: 'Organization', entityId: t.organizationId, data: { fields: Object.keys(dto) } });
    return org;
  }

  /* ------------------------------------------------------------ branches */

  listBranches(t: TenantContext) {
    return this.branches.find(scope(t, { branchField: '_id' })).sort({ name: 1 }).lean();
  }

  async createBranch(t: TenantContext, user: AuthUser, dto: CreateBranchDto) {
    const org = await this.mine(t);
    const { coordinates, ...rest } = dto;
    const branch = await this.branches.create({
      ...rest,
      organizationId: t.organizationId,
      slug: await uniqueSlug(this.branches, `${org.slug}-${dto.city}`),
      ...(coordinates?.length === 2 ? { location: { type: 'Point', coordinates } } : {}),
    });
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'branch.create', entity: 'Branch', entityId: String(branch._id) });
    return branch.toObject();
  }

  async updateBranch(t: TenantContext, user: AuthUser, id: string, dto: UpdateBranchDto) {
    const { coordinates, ...rest } = dto;
    const update: Record<string, unknown> = { ...rest };
    if (coordinates?.length === 2) update.location = { type: 'Point', coordinates };
    // Nested rules are merged field by field so a partial update doesn't wipe the others.
    if (rest.rentalRules) {
      delete update.rentalRules;
      for (const [k, v] of Object.entries(rest.rentalRules)) if (v !== undefined) update[`rentalRules.${k}`] = v;
    }
    const branch = found(
      await this.branches.findOneAndUpdate({ _id: id, ...scope(t, { branchField: '_id' }) }, update, { returnDocument: 'after', runValidators: true }).lean(),
      'Branch',
    );
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'branch.update', entity: 'Branch', entityId: id, data: { fields: Object.keys(dto) } });
    return branch;
  }

  /* ------------------------------------------------------------- members */

  async listMembers(t: TenantContext) {
    return this.memberships
      .find({ organizationId: t.organizationId })
      .populate('userId', 'name email phone status lastActiveAt avatarUrl')
      .sort({ role: 1, createdAt: 1 })
      .lean();
  }

  /**
   * Adds staff or a mechanic. Existing users are attached (one business per user in v1);
   * new people get an `invited` account and a password-setup email.
   */
  async invite(t: TenantContext, actor: AuthUser, dto: InviteMemberDto) {
    await this.assertBranchesBelong(t, dto.branchIds, true);
    const org = await this.mine(t);
    let user = await this.users.findOne({ email: dto.email }).lean();
    if (user) {
      if (user.role === 'super_admin') throw new ConflictException('This person cannot be added to a business');
      if (await this.memberships.exists({ userId: user._id, status: { $ne: 'disabled' } })) {
        throw new ConflictException('This person already belongs to a business');
      }
    }

    const membership = await this.conn.transaction(async (session) => {
      if (!user) {
        const [created] = await this.users.create(
          [
            {
              name: dto.name,
              email: dto.email,
              status: 'invited',
              role: MEMBERSHIP_TO_ROLE[dto.role],
              // Unusable until the invite link sets a real password.
              passwordHash: await this.auth.hashPassword(randomBytes(32).toString('hex')),
            },
          ],
          { session },
        );
        user = created!.toObject();
      } else {
        await this.users.updateOne({ _id: user._id }, { role: MEMBERSHIP_TO_ROLE[dto.role] }, { session });
      }
      const fields = { role: dto.role, branchIds: dto.branchIds, title: dto.title, hourlyRateCents: dto.hourlyRateCents, status: 'active' };
      // Re-inviting someone whose membership here was disabled reactivates it (unique on org + user).
      return this.memberships.findOneAndUpdate(
        { organizationId: t.organizationId, userId: user._id },
        { $set: fields },
        { upsert: true, returnDocument: 'after', session, runValidators: true },
      );
    });

    const invited = user!;
    if (invited.status === 'invited') await this.auth.sendInvite(String(invited._id), invited.email, invited.name, org.name);
    else await this.mail.send({ to: invited.email, subject: `You've been added to ${org.name}`, text: `${org.name} added you to their team on CycleHub as ${dto.role}.` });

    await this.audit.log({ actor, organizationId: t.organizationId, action: 'member.invite', entity: 'Membership', entityId: String(membership!._id), data: { email: dto.email, role: dto.role } });
    return membership!.toObject();
  }

  async updateMember(t: TenantContext, actor: AuthUser, id: string, dto: UpdateMemberDto) {
    const current = found(await this.memberships.findOne({ _id: id, organizationId: t.organizationId }).lean(), 'Member');
    if (current.role === 'owner') throw new ForbiddenException('The owner membership cannot be changed here');
    if (dto.branchIds) await this.assertBranchesBelong(t, dto.branchIds, true);

    const updated = await this.conn.transaction(async (session) => {
      const m = await this.memberships.findOneAndUpdate({ _id: id, organizationId: t.organizationId }, dto, { returnDocument: 'after', session }).lean();
      if (dto.role) await this.users.updateOne({ _id: current.userId }, { role: MEMBERSHIP_TO_ROLE[dto.role] }, { session });
      // A disabled member falls back to a plain customer account.
      if (dto.status === 'disabled') await this.users.updateOne({ _id: current.userId }, { role: 'customer' }, { session });
      if (dto.status === 'active' && current.status === 'disabled') {
        await this.users.updateOne({ _id: current.userId }, { role: MEMBERSHIP_TO_ROLE[(dto.role ?? current.role) as 'staff' | 'mechanic'] }, { session });
      }
      return m;
    });
    await this.audit.log({ actor, organizationId: t.organizationId, action: 'member.update', entity: 'Membership', entityId: id, data: { ...dto } });
    return updated;
  }

  /* ------------------------------------------------------------- public */

  /** Active branches of approved organizations (public locations pages). */
  async publicBranches() {
    const approved = await this.orgs.find({ status: 'approved' }).distinct('_id');
    return this.branches.find({ organizationId: { $in: approved }, active: true }).select(PUBLIC_BRANCH_FIELDS).populate('organizationId', 'name slug').sort({ state: 1, city: 1 }).lean();
  }

  async publicBranch(slug: string) {
    const branch = found(await this.branches.findOne({ slug, active: true }).select(PUBLIC_BRANCH_FIELDS).populate('organizationId', 'name slug status').lean(), 'Branch');
    if ((branch.organizationId as unknown as { status?: string })?.status !== 'approved') found(null, 'Branch');
    return branch;
  }

  /* -------------------------------------------------------------- admin */

  async adminList(q: AdminOrganizationQueryDto) {
    const filter: Record<string, unknown> = {};
    if (q.status) filter.status = q.status;
    const page = await paginate(this.orgs, filter, q, {
      sortable: ['createdAt', 'name', 'status'],
      searchFields: ['name', 'email', 'slug'],
      populate: { path: 'ownerId', select: 'name email' },
    });
    const ids = page.data.map((o) => o._id);
    const [branchCounts, fleetCounts] = await Promise.all([
      this.branches.aggregate<{ _id: Types.ObjectId; n: number }>([{ $match: { organizationId: { $in: ids } } }, { $group: { _id: '$organizationId', n: { $sum: 1 } } }]),
      this.units.aggregate<{ _id: Types.ObjectId; n: number }>([
        { $match: { organizationId: { $in: ids }, status: { $nin: ['sold', 'retired'] } } },
        { $group: { _id: '$organizationId', n: { $sum: 1 } } },
      ]),
    ]);
    const count = (rows: { _id: Types.ObjectId; n: number }[], id: Types.ObjectId) => rows.find((r) => r._id.equals(id))?.n ?? 0;
    return new Paginated(
      page.data.map((o) => ({ ...o, branchCount: count(branchCounts, o._id), fleetSize: count(fleetCounts, o._id) })),
      page.meta,
    );
  }

  async adminGet(id: string) {
    const org = found(await this.orgs.findById(id).populate('ownerId', 'name email phone').lean(), 'Organization');
    const [branches, members] = await Promise.all([
      this.branches.find({ organizationId: id }).lean(),
      this.memberships.find({ organizationId: id }).populate('userId', 'name email status').lean(),
    ]);
    return { ...org, branches, members };
  }

  /** Sets or clears a business's commission override without changing its status. */
  async adminUpdate(actor: AuthUser, id: string, dto: AdminUpdateOrganizationDto) {
    const org = found(await this.orgs.findById(id).lean(), 'Organization');
    const updated = await this.orgs.findByIdAndUpdate(id, { commissionBps: dto.commissionBps }, { returnDocument: 'after' }).lean();
    await this.audit.log({ actor, organizationId: id, action: 'organization.commission', entity: 'Organization', entityId: id, data: { from: org.commissionBps ?? null, to: dto.commissionBps } });
    return updated;
  }

  async setStatus(actor: AuthUser, id: string, dto: SetOrganizationStatusDto) {
    const org = found(await this.orgs.findById(id).lean(), 'Organization');
    if (org.status === dto.status) throw new BadRequestException(`Organization is already ${dto.status}`);
    const update: Record<string, unknown> = { status: dto.status, statusReason: dto.reason ?? null };
    if (dto.status === 'approved') Object.assign(update, { approvedAt: new Date(), approvedBy: actor.id });
    if (dto.commissionBps !== undefined) update.commissionBps = dto.commissionBps;
    const updated = await this.orgs.findByIdAndUpdate(id, update, { returnDocument: 'after' }).lean();

    await this.audit.log({ actor, organizationId: id, action: `organization.${dto.status}`, entity: 'Organization', entityId: id, data: { from: org.status, reason: dto.reason } });
    const owner = await this.users.findById(org.ownerId).select('email name').lean();
    if (owner) {
      const lines: Record<typeof dto.status, string> = {
        approved: `Good news — ${org.name} is approved. Your listings can now go live on CycleHub.`,
        suspended: `${org.name} has been suspended on CycleHub.${dto.reason ? ` Reason: ${dto.reason}` : ''}`,
        rejected: `${org.name}'s application was not approved.${dto.reason ? ` Reason: ${dto.reason}` : ''}`,
      };
      await this.mail.send({ to: owner.email, subject: `CycleHub business update: ${org.name}`, text: lines[dto.status] });
    }
    return updated;
  }

  /* ----------------------------------------------------------- helpers */

  private async assertBranchesBelong(t: TenantContext, ids: string[], requireOne: boolean) {
    if (requireOne && ids.length === 0) throw new BadRequestException('Assign at least one branch');
    const unique = [...new Set(ids)];
    const n = await this.branches.countDocuments({ _id: { $in: unique }, organizationId: t.organizationId });
    if (n !== unique.length) throw new BadRequestException('One or more branches do not belong to this business');
  }
}
