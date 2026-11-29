import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'node:crypto';
import type { Connection, Model, PipelineStage } from 'mongoose';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { Paginated, oid } from '../../common/http.js';
import { escapeRegex, paginate } from '../../common/pagination.js';
import { assertBranchInScope, found, scope } from '../../common/tenant.js';
import { uniqueSlug } from '../../common/text.js';
import { M } from '../../database/models.js';
import type { Branch, InventoryUnit, Listing, Organization, VehicleModel } from '../../database/models.js';
import { AuditService } from '../core/core.module.js';
import {
  SEARCH_SORT,
  type CreateListingDto,
  type CreateUnitDto,
  type ListingQueryDto,
  type MarketplaceQueryDto,
  type SetUnitStatusDto,
  type UnitQueryDto,
  type UpdateListingDto,
  type UpdateUnitDto,
} from './inventory.dto.js';

const OPEN_LISTING: ('draft' | 'active' | 'reserved')[] = ['draft', 'active', 'reserved'];
const MODEL_SUMMARY = 'make makeSlug model year slug category media';
/** Statuses owned by the rentals and listings flows; people cannot move a unit out of them by hand. */
const SYSTEM_STATUSES = ['rented', 'reserved', 'sold'];

@Injectable()
export class InventoryService {
  constructor(
    @InjectConnection() private readonly conn: Connection,
    @InjectModel(M.InventoryUnit) private readonly units: Model<InventoryUnit>,
    @InjectModel(M.Listing) private readonly listings: Model<Listing>,
    @InjectModel(M.VehicleModel) private readonly models: Model<VehicleModel>,
    @InjectModel(M.Branch) private readonly branches: Model<Branch>,
    @InjectModel(M.Organization) private readonly orgs: Model<Organization>,
    private readonly audit: AuditService,
  ) {}

  /* ---------------------------------------------------------- inventory */

  list(t: TenantContext, q: UnitQueryDto) {
    const filter: Record<string, unknown> = scope(t);
    if (q.branchId) {
      assertBranchInScope(t, q.branchId);
      filter.branchId = oid(q.branchId);
    }
    if (q.status) filter.status = q.status;
    if (q.purpose) filter.purpose = q.purpose;
    if (q.modelId) filter.modelId = oid(q.modelId);
    return paginate(this.units, filter, q, {
      sortable: ['createdAt', 'mileage', 'status', 'vin'],
      searchFields: ['vin', 'plate'],
      populate: { path: 'modelId', select: MODEL_SUMMARY },
    });
  }

  async get(t: TenantContext, id: string) {
    return found(await this.units.findOne({ _id: id, ...scope(t) }).populate('modelId', MODEL_SUMMARY).lean(), 'Unit');
  }

  async create(t: TenantContext, actor: AuthUser, dto: CreateUnitDto) {
    assertBranchInScope(t, dto.branchId);
    found(await this.branches.exists({ _id: dto.branchId, organizationId: t.organizationId }), 'Branch');
    found(await this.models.exists({ _id: dto.modelId }), 'Model');
    await this.assertVinFree(dto.vin);
    const unit = await this.units.create({ ...dto, organizationId: oid(t.organizationId), branchId: oid(dto.branchId), modelId: oid(dto.modelId) });
    await this.audit.log({ actor, organizationId: t.organizationId, action: 'inventory.create', entity: 'InventoryUnit', entityId: String(unit._id), data: { vin: unit.vin } });
    return unit.toObject();
  }

  async update(t: TenantContext, actor: AuthUser, id: string, dto: UpdateUnitDto) {
    const unit = found(await this.units.findOne({ _id: id, ...scope(t) }).lean(), 'Unit');
    if (dto.branchId && dto.branchId !== String(unit.branchId)) {
      assertBranchInScope(t, dto.branchId);
      found(await this.branches.exists({ _id: dto.branchId, organizationId: t.organizationId }), 'Branch');
    }
    if (dto.vin && dto.vin !== unit.vin) await this.assertVinFree(dto.vin);
    if (dto.purpose === 'rental' && unit.purpose !== 'rental' && (await this.listings.exists({ unitId: unit._id, status: { $in: OPEN_LISTING } }))) {
      throw new ConflictException('Close this unit’s sale listing before making it rental-only');
    }
    const updated = found(await this.units.findOneAndUpdate({ _id: id, ...scope(t) }, { $set: dto }, { new: true, runValidators: true }).lean(), 'Unit');
    await this.audit.log({ actor, organizationId: t.organizationId, action: 'inventory.update', entity: 'InventoryUnit', entityId: id, data: { fields: Object.keys(dto) } });
    return updated;
  }

  async setStatus(t: TenantContext, actor: AuthUser, id: string, dto: SetUnitStatusDto) {
    const unit = found(await this.units.findOne({ _id: id, ...scope(t) }).lean(), 'Unit');
    const touchesRetired = dto.status === 'retired' || unit.status === 'retired';
    if (touchesRetired && !t.permissions.includes('inventory:write')) throw new ForbiddenException('Retiring or reviving a unit requires inventory:write');
    if (SYSTEM_STATUSES.includes(unit.status)) throw new ConflictException(`A ${unit.status} unit changes status through its rental or sale`);
    if (await this.listings.exists({ unitId: unit._id, status: { $in: OPEN_LISTING } })) {
      throw new ConflictException('Unpublish or close this unit’s listing first');
    }
    // Conditional on the status we read so a concurrent rental or sale is not overwritten.
    const updated = found(
      await this.units.findOneAndUpdate({ _id: id, ...scope(t), status: unit.status }, { $set: { status: dto.status } }, { new: true }).lean(),
      'Unit',
    );
    await this.audit.log({ actor, organizationId: t.organizationId, action: 'inventory.status', entity: 'InventoryUnit', entityId: id, data: { from: unit.status, to: dto.status } });
    return updated;
  }

  private async assertVinFree(vin: string) {
    if (await this.units.exists({ vin })) throw new ConflictException('A unit with this VIN already exists');
  }

  /* ----------------------------------------------------------- listings */

  listListings(t: TenantContext, q: ListingQueryDto) {
    const filter: Record<string, unknown> = scope(t);
    if (q.branchId) {
      assertBranchInScope(t, q.branchId);
      filter.branchId = oid(q.branchId);
    }
    if (q.status) filter.status = q.status;
    return paginate(this.listings, filter, q, {
      sortable: ['createdAt', 'listedAt', 'price', 'mileage'],
      searchFields: ['slug', 'vinLast6'],
      populate: { path: 'modelId', select: MODEL_SUMMARY },
    });
  }

  async getListing(t: TenantContext, id: string) {
    return found(await this.listings.findOne({ _id: id, ...scope(t) }).populate('modelId', MODEL_SUMMARY).lean(), 'Listing');
  }

  async createListing(t: TenantContext, actor: AuthUser, dto: CreateListingDto) {
    const unit = found(await this.units.findOne({ _id: dto.unitId, ...scope(t) }).lean(), 'Unit');
    if (unit.purpose === 'rental') throw new ConflictException('This unit is rental-only; change its purpose to sell it');
    if (unit.status === 'sold' || unit.status === 'retired') throw new ConflictException(`A ${unit.status} unit cannot be listed`);
    if (await this.listings.exists({ unitId: unit._id, status: { $in: OPEN_LISTING } })) throw new ConflictException('This unit already has an open listing');
    const model = found(await this.models.findById(unit.modelId).select('make model year').lean(), 'Model');
    const slug = await uniqueSlug(this.listings, `${model.year}-${model.make}-${model.model}-${randomBytes(3).toString('hex')}`);
    const listing = await this.listings.create({
      ...dto,
      unitId: unit._id,
      organizationId: unit.organizationId,
      branchId: unit.branchId,
      modelId: unit.modelId,
      condition: unit.condition,
      mileage: unit.mileage,
      color: unit.color,
      vinLast6: unit.vin.slice(-6),
      slug,
    });
    await this.audit.log({ actor, organizationId: t.organizationId, action: 'listing.create', entity: 'Listing', entityId: String(listing._id), data: { unitId: dto.unitId, price: dto.price } });
    return listing.toObject();
  }

  async updateListing(t: TenantContext, actor: AuthUser, id: string, dto: UpdateListingDto) {
    const listing = found(await this.listings.findOne({ _id: id, ...scope(t) }).lean(), 'Listing');
    if (listing.status === 'sold') throw new ConflictException('A sold listing cannot be edited');
    const updated = found(await this.listings.findOneAndUpdate({ _id: id, ...scope(t) }, { $set: dto }, { new: true, runValidators: true }).lean(), 'Listing');
    await this.audit.log({ actor, organizationId: t.organizationId, action: 'listing.update', entity: 'Listing', entityId: id, data: { fields: Object.keys(dto) } });
    return updated;
  }

  async publish(t: TenantContext, actor: AuthUser, id: string) {
    const listing = found(await this.listings.findOne({ _id: id, ...scope(t) }).lean(), 'Listing');
    if (listing.status !== 'draft') throw new ConflictException('Only draft listings can be published');
    if (!(await this.orgs.exists({ _id: t.organizationId, status: 'approved' }))) {
      throw new ConflictException('Your business must be approved before listings go live');
    }
    const unit = found(await this.units.findOne({ _id: listing.unitId, ...scope(t) }).lean(), 'Unit');
    if (unit.status === 'sold' || unit.status === 'retired') throw new ConflictException(`A ${unit.status} unit cannot be listed`);
    const updated = await this.conn.transaction(async (session) => {
      // Refresh the details that may have changed since the draft was created.
      const doc = await this.listings.findOneAndUpdate(
        { _id: id, ...scope(t), status: 'draft' },
        { $set: { status: 'active', listedAt: new Date(), condition: unit.condition, mileage: unit.mileage, color: unit.color } },
        { new: true, session },
      ).lean();
      if (!doc) throw new ConflictException('Only draft listings can be published');
      if (unit.purpose === 'sale') await this.units.updateOne({ _id: unit._id, status: 'available' }, { $set: { status: 'for_sale' } }, { session });
      return doc;
    });
    await this.audit.log({ actor, organizationId: t.organizationId, action: 'listing.publish', entity: 'Listing', entityId: id });
    return updated;
  }

  async unpublish(t: TenantContext, actor: AuthUser, id: string) {
    const listing = found(await this.listings.findOne({ _id: id, ...scope(t) }).lean(), 'Listing');
    if (listing.status !== 'active') throw new ConflictException('Only active listings can be unpublished');
    const updated = await this.conn.transaction(async (session) => {
      const doc = await this.listings.findOneAndUpdate({ _id: id, ...scope(t), status: 'active' }, { $set: { status: 'draft' } }, { new: true, session }).lean();
      if (!doc) throw new ConflictException('Only active listings can be unpublished');
      await this.units.updateOne({ _id: listing.unitId, status: 'for_sale' }, { $set: { status: 'available' } }, { session });
      return doc;
    });
    await this.audit.log({ actor, organizationId: t.organizationId, action: 'listing.unpublish', entity: 'Listing', entityId: id });
    return updated;
  }

  async markSold(t: TenantContext, actor: AuthUser, id: string) {
    const listing = found(await this.listings.findOne({ _id: id, ...scope(t) }).lean(), 'Listing');
    if (listing.status !== 'active' && listing.status !== 'reserved') throw new ConflictException('Only active or reserved listings can be marked sold');
    const updated = await this.conn.transaction(async (session) => {
      const doc = await this.listings.findOneAndUpdate(
        { _id: id, ...scope(t), status: { $in: ['active', 'reserved'] } },
        { $set: { status: 'sold', soldAt: new Date() } },
        { new: true, session },
      ).lean();
      if (!doc) throw new ConflictException('Listing is no longer open');
      await this.units.updateOne({ _id: listing.unitId, organizationId: t.organizationId }, { $set: { status: 'sold' } }, { session });
      return doc;
    });
    await this.audit.log({ actor, organizationId: t.organizationId, action: 'listing.sold', entity: 'Listing', entityId: id, data: { price: listing.price } });
    return updated;
  }

  /* ------------------------------------------------------- marketplace */

  /** Joins model, branch and organization so filters on them work; only approved organizations show up. */
  async marketplace(q: MarketplaceQueryDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 20;
    const base: Record<string, unknown> = { status: 'active' };
    if (q.condition) base.condition = q.condition;
    if (q.minPrice !== undefined || q.maxPrice !== undefined) {
      base.price = { ...(q.minPrice !== undefined && { $gte: q.minPrice }), ...(q.maxPrice !== undefined && { $lte: q.maxPrice }) };
    }
    if (q.maxMileage !== undefined) base.mileage = { $lte: q.maxMileage };

    const joined: Record<string, unknown> = { 'organization.status': 'approved' };
    if (q.category) joined['model.category'] = q.category;
    if (q.make) joined['model.makeSlug'] = q.make.toLowerCase();
    if (q.yearFrom !== undefined || q.yearTo !== undefined) {
      joined['model.year'] = { ...(q.yearFrom !== undefined && { $gte: q.yearFrom }), ...(q.yearTo !== undefined && { $lte: q.yearTo }) };
    }
    if (q.state) joined['branch.state'] = new RegExp(`^${escapeRegex(q.state)}$`, 'i');
    if (q.q) {
      const rx = new RegExp(escapeRegex(q.q), 'i');
      joined.$or = [{ 'model.make': rx }, { 'model.model': rx }];
    }

    const sortKey = (SEARCH_SORT as readonly string[]).includes(q.sort ?? '') ? (q.sort as string) : '-listedAt';
    const sort = { [sortKey.replace(/^-/, '')]: sortKey.startsWith('-') ? -1 : 1, _id: 1 } as Record<string, 1 | -1>;

    const lookup = (from: string, local: string, as: string): PipelineStage[] => [
      { $lookup: { from, localField: local, foreignField: '_id', as } },
      { $unwind: `$${as}` },
    ];
    const pipeline: PipelineStage[] = [
      { $match: base },
      ...lookup('organizations', 'organizationId', 'organization'),
      ...lookup('vehiclemodels', 'modelId', 'model'),
      ...lookup('branches', 'branchId', 'branch'),
      { $match: joined },
      { $sort: sort },
      {
        $facet: {
          data: [
            { $skip: (page - 1) * limit },
            { $limit: limit },
            {
              $project: {
                organizationId: 1, branchId: 1, modelId: 1, slug: 1, condition: 1, price: 1, msrp: 1, mileage: 1, color: 1,
                vinLast6: 1, status: 1, features: 1, media: 1, listedAt: 1,
                model: { _id: '$model._id', make: '$model.make', makeSlug: '$model.makeSlug', model: '$model.model', year: '$model.year', slug: '$model.slug', category: '$model.category', media: '$model.media' },
                branch: { _id: '$branch._id', name: '$branch.name', slug: '$branch.slug', city: '$branch.city', state: '$branch.state' },
              },
            },
          ],
          total: [{ $count: 'n' }],
        },
      },
    ];
    const [res] = await this.listings.aggregate<{ data: unknown[]; total: { n: number }[] }>(pipeline);
    const total = res?.total[0]?.n ?? 0;
    return new Paginated(res?.data ?? [], { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });
  }

  /** Active or sold listings of approved organizations; drafts and unapproved organizations are a 404. */
  async marketplaceListing(slug: string) {
    const listing = found(await this.listings.findOne({ slug: slug.toLowerCase(), status: { $in: ['active', 'sold'] } }).select('-photos').lean(), 'Listing');
    const org = found(await this.orgs.findOne({ _id: listing.organizationId, status: 'approved' }).select('name slug').lean(), 'Listing');
    const [model, branch] = await Promise.all([
      this.models.findById(listing.modelId).lean(),
      this.branches.findById(listing.branchId).select('name slug city state address phone hours media').lean(),
    ]);
    return { ...listing, model, branch, organization: { id: org._id, name: org.name, slug: org.slug } };
  }
}
