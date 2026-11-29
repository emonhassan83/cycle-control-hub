import { Paginated } from '../../common/http.js';
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { oid } from '../../common/http.js';
import { escapeRegex, paginate } from '../../common/pagination.js';
import { found, scope } from '../../common/tenant.js';
import { uniqueSlug } from '../../common/text.js';
import { M } from '../../database/models.js';
import type { Brand, Category, Organization, Product, StockLevel } from '../../database/models.js';
import { AuditService } from '../core/core.module.js';
import type { CreateProductDto, FitsQueryDto, OrgProductQueryDto, ProductQueryDto, UpdateProductDto } from './products.dto.js';

export type StockState = 'in_stock' | 'low_stock' | 'out_of_stock';

/** Sum of `onHand − reserved` over branches: 0 → out, at or below the summed reorder points → low. */
export function stockState(available: number, reorderPoints: number): StockState {
  if (available <= 0) return 'out_of_stock';
  return available <= reorderPoints ? 'low_stock' : 'in_stock';
}

const SORTS: Record<string, string> = { price: 'price', '-price': '-price', rating: '-ratingAvg', newest: '-createdAt' };

const fitsFilter = (make: string, model: string, year: number) => ({
  $or: [
    { universal: true },
    { fitment: { $elemMatch: { makeSlug: make, model: new RegExp(`^${escapeRegex(model)}$`, 'i'), yearFrom: { $lte: year }, yearTo: { $gte: year } } } },
  ],
});

const fitsVehicle = (p: Pick<Product, 'universal' | 'fitment'>, make: string, model: string, year: number) =>
  p.universal || p.fitment.some((f) => f.makeSlug === make && f.model.toLowerCase() === model.toLowerCase() && f.yearFrom <= year && year <= f.yearTo);

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(M.Product) private readonly products: Model<Product>,
    @InjectModel(M.StockLevel) private readonly levels: Model<StockLevel>,
    @InjectModel(M.Category) private readonly categories: Model<Category>,
    @InjectModel(M.Brand) private readonly brands: Model<Brand>,
    @InjectModel(M.Organization) private readonly orgs: Model<Organization>,
    private readonly audit: AuditService,
  ) {}

  /* -------------------------------------------------------------- public */

  private approvedOrgIds() {
    return this.orgs.find({ status: 'approved' }).distinct('_id');
  }

  /** `productId → { available, reorder }` across all branches. */
  private async stockTotals(productIds: Types.ObjectId[]) {
    const rows = await this.levels.aggregate<{ _id: Types.ObjectId; available: number; reorder: number }>([
      { $match: { productId: { $in: productIds } } },
      { $group: { _id: '$productId', available: { $sum: { $subtract: ['$onHand', '$reserved'] } }, reorder: { $sum: '$reorderPoint' } } },
    ]);
    return new Map(rows.map((r) => [String(r._id), r]));
  }

  async list(q: ProductQueryDto) {
    const filter: Record<string, unknown> = { status: 'active', organizationId: { $in: await this.approvedOrgIds() } };
    const and: Record<string, unknown>[] = [];

    if (q.category || q.group) {
      const catFilter: Record<string, unknown> = { ...(q.category ? { slug: q.category } : {}), ...(q.group ? { group: q.group } : {}) };
      const cats = await this.categories.find(catFilter as never).distinct('_id');
      filter.categoryId = { $in: cats };
    }
    if (q.brand) {
      const brand = await this.brands.findOne({ slug: q.brand }).select('_id').lean();
      filter.brandId = brand?._id ?? null;
    }
    if (q.origin) filter.origin = q.origin;
    if (q.minPrice !== undefined || q.maxPrice !== undefined) {
      filter.price = { ...(q.minPrice !== undefined ? { $gte: q.minPrice } : {}), ...(q.maxPrice !== undefined ? { $lte: q.maxPrice } : {}) };
    }
    const vehicle = q.make && q.model && q.year ? { make: q.make, model: q.model, year: q.year } : null;
    if (vehicle && q.fitsOnly !== false) and.push(fitsFilter(vehicle.make, vehicle.model, vehicle.year));
    if (q.inStock) {
      const ids = await this.levels
        .aggregate<{ _id: Types.ObjectId }>([
          { $group: { _id: '$productId', available: { $sum: { $subtract: ['$onHand', '$reserved'] } } } },
          { $match: { available: { $gt: 0 } } },
        ])
        .then((rows) => rows.map((r) => r._id));
      filter._id = { $in: ids };
    }
    if (and.length) filter.$and = and;

    const page = await paginate(this.products, filter as never, { ...q, sort: SORTS[q.sort ?? ''] }, {
      sortable: ['price', 'ratingAvg', 'createdAt'],
      defaultSort: { createdAt: -1 },
      searchFields: ['name', 'sku'],
      select: '-cost',
      populate: [
        { path: 'brandId', select: 'name slug' },
        { path: 'categoryId', select: 'name slug group' },
      ],
    });
    const totals = await this.stockTotals(page.data.map((p) => p._id));
    const data = page.data.map((p) => {
      const t = totals.get(String(p._id));
      return {
        ...p,
        stock: stockState(t?.available ?? 0, t?.reorder ?? 0),
        fits: vehicle ? fitsVehicle(p, vehicle.make, vehicle.model, vehicle.year) : null,
      };
    });
    return new Paginated(data, page.meta);
  }

  private async publicProduct(slug: string) {
    const product = found(
      await this.products
        .findOne({ slug, status: 'active', organizationId: { $in: await this.approvedOrgIds() } })
        .select('-cost')
        .populate('brandId', 'name slug tagline')
        .populate('categoryId', 'name slug group')
        .lean(),
      'Product',
    );
    return product;
  }

  async detail(slug: string) {
    const product = await this.publicProduct(slug);
    const levels = await this.levels.find({ productId: product._id }).populate('branchId', 'city state name').lean();
    const availability = levels.map((l) => ({
      branchId: String((l.branchId as unknown as { _id: Types.ObjectId })._id),
      city: (l.branchId as unknown as { city: string }).city,
      available: Math.max(0, l.onHand - l.reserved),
    }));
    const available = levels.reduce((s, l) => s + (l.onHand - l.reserved), 0);
    const reorder = levels.reduce((s, l) => s + l.reorderPoint, 0);
    const related = await this.products
      .find({ _id: { $ne: product._id }, status: 'active', organizationId: { $in: await this.approvedOrgIds() }, categoryId: (product.categoryId as unknown as { _id: Types.ObjectId })._id })
      .select('-cost')
      .sort({ ratingAvg: -1 })
      .limit(4)
      .lean();
    const relatedTotals = await this.stockTotals(related.map((p) => p._id));
    return {
      ...product,
      stock: stockState(available, reorder),
      availability,
      related: related.map((p) => {
        const t = relatedTotals.get(String(p._id));
        return { ...p, stock: stockState(t?.available ?? 0, t?.reorder ?? 0) };
      }),
    };
  }

  async fits(slug: string, q: FitsQueryDto) {
    const product = await this.publicProduct(slug);
    return { fits: fitsVehicle(product, q.make, q.model, q.year), universal: product.universal };
  }

  /* ----------------------------------------------------------------- org */

  listForOrg(t: TenantContext, q: OrgProductQueryDto) {
    const filter: Record<string, unknown> = { ...scope(t, { branchField: false }) };
    if (q.status) filter.status = q.status;
    if (q.categoryId) filter.categoryId = oid(q.categoryId);
    return paginate(this.products, filter as never, q, {
      sortable: ['name', 'price', 'createdAt', 'sku'],
      searchFields: ['name', 'sku'],
      populate: [
        { path: 'brandId', select: 'name slug' },
        { path: 'categoryId', select: 'name slug group' },
      ],
    });
  }

  async getForOrg(t: TenantContext, id: string) {
    return found(await this.products.findOne({ _id: id, ...scope(t, { branchField: false }) }).lean(), 'Product');
  }

  private async assertRefs(dto: { categoryId?: string; brandId?: string; fitment?: { yearFrom: number; yearTo: number }[] }) {
    if (dto.categoryId && !(await this.categories.exists({ _id: dto.categoryId }))) throw new BadRequestException('Category does not exist');
    if (dto.brandId && !(await this.brands.exists({ _id: dto.brandId }))) throw new BadRequestException('Brand does not exist');
    if (dto.fitment?.some((f) => f.yearFrom > f.yearTo)) throw new BadRequestException('Fitment yearFrom must not exceed yearTo');
  }

  async create(t: TenantContext, user: AuthUser, dto: CreateProductDto) {
    await this.assertRefs(dto);
    const sku = dto.sku.trim().toUpperCase();
    if (await this.products.exists({ organizationId: t.organizationId, sku })) throw new ConflictException(`SKU ${sku} already exists`);
    const product = await this.products.create({
      ...dto,
      sku,
      slug: await uniqueSlug(this.products, dto.name),
      organizationId: t.organizationId,
    } as never);
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'product.create', entity: 'Product', entityId: String(product._id) });
    return product.toObject();
  }

  async update(t: TenantContext, user: AuthUser, id: string, dto: UpdateProductDto) {
    await this.assertRefs(dto);
    const update: Record<string, unknown> = { ...dto };
    if (dto.sku) {
      update.sku = dto.sku.trim().toUpperCase();
      if (await this.products.exists({ organizationId: t.organizationId, sku: update.sku as string, _id: { $ne: id } })) throw new ConflictException(`SKU ${String(update.sku)} already exists`);
    }
    const product = found(
      await this.products.findOneAndUpdate({ _id: id, ...scope(t, { branchField: false }) }, update, { returnDocument: 'after', runValidators: true }).lean(),
      'Product',
    );
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'product.update', entity: 'Product', entityId: id, data: { fields: Object.keys(dto) } });
    return product;
  }

  /** Products are archived, never deleted: orders and invoices keep referencing them. */
  async archive(t: TenantContext, user: AuthUser, id: string) {
    const product = found(
      await this.products.findOneAndUpdate({ _id: id, ...scope(t, { branchField: false }) }, { status: 'archived' }, { returnDocument: 'after' }).lean(),
      'Product',
    );
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'product.archive', entity: 'Product', entityId: id });
    return product;
  }
}
