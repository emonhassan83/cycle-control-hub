import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { oid } from '../../common/http.js';
import { paginate } from '../../common/pagination.js';
import { assertBranchInScope, found, scope } from '../../common/tenant.js';
import { slugify, uniqueSlug } from '../../common/text.js';
import { M } from '../../database/models.js';
import type {
  Booking,
  Branch,
  Brand,
  Category,
  Experience,
  InventoryUnit,
  Listing,
  Make,
  Organization,
  Product,
  RentalRate,
  VehicleModel,
} from '../../database/models.js';
import { AuditService } from '../core/core.module.js';
import type {
  AdminModelQueryDto,
  BrandDto,
  CategoryDto,
  CategoryQueryDto,
  CreateExperienceDto,
  CreateModelDto,
  ExperienceQueryDto,
  MakeDto,
  ModelQueryDto,
  UpdateBrandDto,
  UpdateCategoryDto,
  UpdateExperienceDto,
  UpdateMakeDto,
  UpdateModelDto,
} from './catalog.dto.js';

const MODEL_SORT = ['year', 'model', 'make', 'createdAt'];

@Injectable()
export class CatalogService {
  constructor(
    @InjectModel(M.Make) private readonly makes: Model<Make>,
    @InjectModel(M.VehicleModel) private readonly models: Model<VehicleModel>,
    @InjectModel(M.Category) private readonly categories: Model<Category>,
    @InjectModel(M.Brand) private readonly brands: Model<Brand>,
    @InjectModel(M.Experience) private readonly experiences: Model<Experience>,
    @InjectModel(M.Organization) private readonly orgs: Model<Organization>,
    @InjectModel(M.Branch) private readonly branches: Model<Branch>,
    @InjectModel(M.InventoryUnit) private readonly units: Model<InventoryUnit>,
    @InjectModel(M.Listing) private readonly listings: Model<Listing>,
    @InjectModel(M.RentalRate) private readonly rates: Model<RentalRate>,
    @InjectModel(M.Booking) private readonly bookings: Model<Booking>,
    @InjectModel(M.Product) private readonly products: Model<Product>,
    private readonly audit: AuditService,
  ) {}

  /* ------------------------------------------------------------- public */

  /** Active makes with their active model names and years (the vehicle picker). */
  async publicMakes() {
    const [makes, models] = await Promise.all([
      this.makes.find({ active: true }).sort({ name: 1 }).lean(),
      this.models.find({ active: true }).select('makeId model year').sort({ model: 1, year: 1 }).lean(),
    ]);
    const byMake = new Map<string, Map<string, number[]>>();
    for (const m of models) {
      const perMake = byMake.get(String(m.makeId)) ?? new Map<string, number[]>();
      perMake.set(m.model, [...(perMake.get(m.model) ?? []), m.year]);
      byMake.set(String(m.makeId), perMake);
    }
    return makes.map((mk) => ({
      name: mk.name,
      slug: mk.slug,
      models: [...(byMake.get(String(mk._id)) ?? [])].map(([name, years]) => ({ name, years })),
    }));
  }

  publicModels(q: ModelQueryDto) {
    return this.modelList({ active: true }, q);
  }

  async publicModel(slug: string) {
    return found(await this.models.findOne({ slug: slug.toLowerCase(), active: true }).lean(), 'Model');
  }

  private modelList(base: Record<string, unknown>, q: ModelQueryDto) {
    const filter: Record<string, unknown> = { ...base };
    if (q.category) filter.category = q.category;
    if (q.make) filter.makeSlug = q.make.toLowerCase();
    if (q.year) filter.year = q.year;
    return paginate(this.models, filter, q, {
      sortable: MODEL_SORT,
      defaultSort: { make: 1, model: 1, year: -1 },
      searchFields: ['make', 'model'],
    });
  }

  categoryList(q: CategoryQueryDto) {
    return this.categories.find(q.group ? { group: q.group } : {}).sort({ group: 1, sort: 1, name: 1 }).lean();
  }

  brandList() {
    return this.brands.find().sort({ name: 1 }).lean();
  }

  async brand(slug: string) {
    return found(await this.brands.findOne({ slug: slug.toLowerCase() }).lean(), 'Brand');
  }

  /** Experiences are public only while active and run by an approved organization. */
  async publicExperiences(q: ExperienceQueryDto) {
    const approved = await this.orgs.find({ status: 'approved' }).distinct('_id');
    const filter: Record<string, unknown> = { active: true, organizationId: { $in: approved } };
    if (q.region) filter.region = q.region;
    if (q.difficulty) filter.difficulty = q.difficulty;
    return paginate(this.experiences, filter, q, {
      sortable: ['priceFrom', 'days', 'name', 'createdAt'],
      defaultSort: { name: 1 },
      searchFields: ['name', 'region', 'summary'],
    });
  }

  async publicExperience(slug: string) {
    const exp = found(await this.experiences.findOne({ slug: slug.toLowerCase(), active: true }).lean(), 'Experience');
    const org = found(await this.orgs.findOne({ _id: exp.organizationId, status: 'approved' }).select('name slug').lean(), 'Experience');
    const branch = await this.branches.findOne({ _id: exp.startBranchId }).select('name slug city state').lean();
    return { ...exp, organization: { id: org._id, name: org.name, slug: org.slug }, startBranch: branch };
  }

  /* -------------------------------------------------------------- admin */

  adminModels(q: AdminModelQueryDto) {
    return this.modelList(q.active === undefined ? {} : { active: q.active }, q);
  }

  async adminModel(id: string) {
    return found(await this.models.findById(id).lean(), 'Model');
  }

  makeList() {
    return this.makes.find().sort({ name: 1 }).lean();
  }

  async createMake(actor: AuthUser, dto: MakeDto) {
    const make = await this.makes.create({ ...dto, slug: await uniqueSlug(this.makes, dto.name) });
    await this.audit.log({ actor, action: 'catalog.make.create', entity: 'Make', entityId: String(make._id), data: { name: dto.name } });
    return make.toObject();
  }

  async updateMake(actor: AuthUser, id: string, dto: UpdateMakeDto) {
    const make = found(await this.makes.findByIdAndUpdate(id, { $set: dto }, { new: true, runValidators: true }).lean(), 'Make');
    if (dto.name) await this.models.updateMany({ makeId: make._id }, { $set: { make: make.name } });
    await this.audit.log({ actor, action: 'catalog.make.update', entity: 'Make', entityId: id, data: { fields: Object.keys(dto) } });
    return make;
  }

  async deleteMake(actor: AuthUser, id: string) {
    found(await this.makes.exists({ _id: id }), 'Make');
    if (await this.models.exists({ makeId: id })) throw new ConflictException('This make has models; deactivate it instead');
    await this.makes.deleteOne({ _id: id });
    await this.audit.log({ actor, action: 'catalog.make.delete', entity: 'Make', entityId: id });
  }

  async createModel(actor: AuthUser, dto: CreateModelDto) {
    const make = found(await this.makes.findById(dto.makeId).lean(), 'Make');
    const slug = await uniqueSlug(this.models, `${make.name}-${dto.model}-${dto.year}`);
    const doc = await this.models.create({ ...dto, makeId: make._id, make: make.name, makeSlug: make.slug, slug });
    await this.audit.log({ actor, action: 'catalog.model.create', entity: 'VehicleModel', entityId: String(doc._id), data: { slug } });
    return doc.toObject();
  }

  async updateModel(actor: AuthUser, id: string, dto: UpdateModelDto) {
    const current = found(await this.models.findById(id).lean(), 'Model');
    const set: Record<string, unknown> = { ...dto };
    if (dto.makeId) {
      const make = found(await this.makes.findById(dto.makeId).lean(), 'Make');
      Object.assign(set, { makeId: make._id, make: make.name, makeSlug: make.slug });
    }
    const make = (set.make as string | undefined) ?? current.make;
    const base = slugify(`${make}-${dto.model ?? current.model}-${dto.year ?? current.year}`);
    // Keep the existing slug (including a collision suffix) while the identity is unchanged.
    if (base !== current.slug && !current.slug.startsWith(`${base}-`)) set.slug = await uniqueSlug(this.models, base);
    const doc = found(await this.models.findByIdAndUpdate(id, { $set: set }, { new: true, runValidators: true }).lean(), 'Model');
    await this.audit.log({ actor, action: 'catalog.model.update', entity: 'VehicleModel', entityId: id, data: { fields: Object.keys(dto) } });
    return doc;
  }

  async deleteModel(actor: AuthUser, id: string) {
    found(await this.models.exists({ _id: id }), 'Model');
    const refs = await Promise.all([
      this.units.exists({ modelId: id }),
      this.rates.exists({ modelId: id }),
      this.listings.exists({ modelId: id }),
      this.bookings.exists({ modelId: id }),
    ]);
    if (refs.some(Boolean)) throw new ConflictException('This model is in use by fleets, rates or bookings; deactivate it instead');
    await this.models.deleteOne({ _id: id });
    await this.audit.log({ actor, action: 'catalog.model.delete', entity: 'VehicleModel', entityId: id });
  }

  async createCategory(actor: AuthUser, dto: CategoryDto) {
    const doc = await this.categories.create({ ...dto, slug: await uniqueSlug(this.categories, dto.name) });
    await this.audit.log({ actor, action: 'catalog.category.create', entity: 'Category', entityId: String(doc._id) });
    return doc.toObject();
  }

  async updateCategory(actor: AuthUser, id: string, dto: UpdateCategoryDto) {
    const doc = found(await this.categories.findByIdAndUpdate(id, { $set: dto }, { new: true, runValidators: true }).lean(), 'Category');
    await this.audit.log({ actor, action: 'catalog.category.update', entity: 'Category', entityId: id, data: { fields: Object.keys(dto) } });
    return doc;
  }

  async deleteCategory(actor: AuthUser, id: string) {
    found(await this.categories.exists({ _id: id }), 'Category');
    if (await this.products.exists({ categoryId: id })) throw new ConflictException('This category has products and cannot be deleted');
    await this.categories.deleteOne({ _id: id });
    await this.audit.log({ actor, action: 'catalog.category.delete', entity: 'Category', entityId: id });
  }

  async createBrand(actor: AuthUser, dto: BrandDto) {
    const doc = await this.brands.create({ ...dto, slug: await uniqueSlug(this.brands, dto.name) });
    await this.audit.log({ actor, action: 'catalog.brand.create', entity: 'Brand', entityId: String(doc._id) });
    return doc.toObject();
  }

  async updateBrand(actor: AuthUser, id: string, dto: UpdateBrandDto) {
    const doc = found(await this.brands.findByIdAndUpdate(id, { $set: dto }, { new: true, runValidators: true }).lean(), 'Brand');
    await this.audit.log({ actor, action: 'catalog.brand.update', entity: 'Brand', entityId: id, data: { fields: Object.keys(dto) } });
    return doc;
  }

  async deleteBrand(actor: AuthUser, id: string) {
    found(await this.brands.exists({ _id: id }), 'Brand');
    if (await this.products.exists({ brandId: id })) throw new ConflictException('This brand has products and cannot be deleted');
    await this.brands.deleteOne({ _id: id });
    await this.audit.log({ actor, action: 'catalog.brand.delete', entity: 'Brand', entityId: id });
  }

  /* ---------------------------------------------------------------- org */

  orgExperiences(t: TenantContext, q: ExperienceQueryDto) {
    const filter: Record<string, unknown> = scope(t, { branchField: false });
    if (q.region) filter.region = q.region;
    if (q.difficulty) filter.difficulty = q.difficulty;
    return paginate(this.experiences, filter, q, { sortable: ['name', 'priceFrom', 'days', 'createdAt'], searchFields: ['name', 'region'] });
  }

  async orgExperience(t: TenantContext, id: string) {
    return found(await this.experiences.findOne({ _id: id, ...scope(t, { branchField: false }) }).lean(), 'Experience');
  }

  async createExperience(t: TenantContext, actor: AuthUser, dto: CreateExperienceDto) {
    await this.assertOwnBranch(t, dto.startBranchId);
    const slug = await uniqueSlug(this.experiences, dto.name);
    const doc = await this.experiences.create({ ...dto, organizationId: oid(t.organizationId), startBranchId: oid(dto.startBranchId), slug });
    await this.audit.log({ actor, organizationId: t.organizationId, action: 'experience.create', entity: 'Experience', entityId: String(doc._id) });
    return doc.toObject();
  }

  async updateExperience(t: TenantContext, actor: AuthUser, id: string, dto: UpdateExperienceDto) {
    if (dto.startBranchId) await this.assertOwnBranch(t, dto.startBranchId);
    const doc = found(
      await this.experiences.findOneAndUpdate({ _id: id, ...scope(t, { branchField: false }) }, { $set: dto }, { new: true, runValidators: true }).lean(),
      'Experience',
    );
    await this.audit.log({ actor, organizationId: t.organizationId, action: 'experience.update', entity: 'Experience', entityId: id, data: { fields: Object.keys(dto) } });
    return doc;
  }

  async deleteExperience(t: TenantContext, actor: AuthUser, id: string) {
    found(await this.experiences.findOneAndDelete({ _id: id, ...scope(t, { branchField: false }) }).lean(), 'Experience');
    await this.audit.log({ actor, organizationId: t.organizationId, action: 'experience.delete', entity: 'Experience', entityId: id });
  }

  private async assertOwnBranch(t: TenantContext, branchId: string) {
    assertBranchInScope(t, branchId);
    found(await this.branches.exists({ _id: branchId, organizationId: t.organizationId }), 'Branch');
  }
}
