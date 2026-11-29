import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { found } from '../../common/tenant.js';
import { M } from '../../database/models.js';
import type { Cart, Organization, Product, StockLevel } from '../../database/models.js';
import { stockState } from '../products/products.service.js';
import { CouponsService } from './coupons.service.js';
import type { SetCartItemDto } from './orders.dto.js';

@Injectable()
export class CartService {
  constructor(
    @InjectModel(M.Cart) private readonly carts: Model<Cart>,
    @InjectModel(M.Product) private readonly products: Model<Product>,
    @InjectModel(M.StockLevel) private readonly levels: Model<StockLevel>,
    @InjectModel(M.Organization) private readonly orgs: Model<Organization>,
    private readonly coupons: CouponsService,
  ) {}

  /** Cart lines with live price, stock and totals. Archived/unavailable products are dropped. */
  async get(userId: string) {
    const cart = await this.carts.findOne({ userId }).lean();
    const items = cart?.items ?? [];
    const approved = await this.orgs.find({ status: 'approved' }).distinct('_id');
    const products = await this.products
      .find({ _id: { $in: items.map((i) => i.productId) }, status: 'active', organizationId: { $in: approved } })
      .select('name slug sku price media organizationId')
      .lean();
    const byId = new Map(products.map((p) => [String(p._id), p]));
    const levels = await this.levels.find({ productId: { $in: products.map((p) => p._id) } }).lean();

    const lines = items.flatMap((i) => {
      const p = byId.get(String(i.productId));
      if (!p) return [];
      const mine = levels.filter((l) => String(l.productId) === String(p._id));
      const atBranch = mine.find((l) => String(l.branchId) === String(i.branchId));
      return [
        {
          productId: String(p._id),
          organizationId: String(p.organizationId),
          branchId: String(i.branchId),
          name: p.name,
          slug: p.slug,
          sku: p.sku,
          media: p.media,
          unitPrice: p.price,
          quantity: i.quantity,
          lineTotal: p.price * i.quantity,
          available: atBranch ? Math.max(0, atBranch.onHand - atBranch.reserved) : 0,
          stock: stockState(
            mine.reduce((s, l) => s + (l.onHand - l.reserved), 0),
            mine.reduce((s, l) => s + l.reorderPoint, 0),
          ),
        },
      ];
    });
    return { lines, subtotal: lines.reduce((s, l) => s + l.lineTotal, 0), itemCount: lines.reduce((s, l) => s + l.quantity, 0) };
  }

  /** Sets the quantity of a product (0 removes it). */
  async setItem(userId: string, dto: SetCartItemDto) {
    if (dto.quantity === 0) return this.removeItem(userId, dto.productId);

    const approved = await this.orgs.find({ status: 'approved' }).distinct('_id');
    const product = found(await this.products.findOne({ _id: dto.productId, status: 'active', organizationId: { $in: approved } }).select('_id').lean(), 'Product');
    const levels = await this.levels.find({ productId: product._id }).lean();
    const level = dto.branchId
      ? levels.find((l) => String(l.branchId) === dto.branchId)
      : levels.sort((a, b) => b.onHand - b.reserved - (a.onHand - a.reserved))[0];
    if (!level) throw new ConflictException('This product is not stocked at that location');
    const item = { productId: product._id, branchId: level.branchId, quantity: dto.quantity };

    const uid = new Types.ObjectId(userId);
    const set = () =>
      this.carts.updateOne({ userId: uid, 'items.productId': product._id }, { $set: { 'items.$.quantity': item.quantity, 'items.$.branchId': item.branchId } });
    if ((await set()).matchedCount === 0) {
      const add = () => this.carts.updateOne({ userId: uid, 'items.productId': { $ne: product._id } }, { $push: { items: item } }, { upsert: true });
      // A concurrent add of the same product trips the unique userId index; then the line exists and we just update it.
      await add().catch(async (e: { code?: number }) => {
        if (e.code !== 11000) throw e;
        await set();
      });
    }
    return this.get(userId);
  }

  async removeItem(userId: string, productId: string) {
    await this.carts.updateOne({ userId }, { $pull: { items: { productId } } });
    return this.get(userId);
  }

  async clear(userId: string) {
    await this.carts.updateOne({ userId }, { $set: { items: [] } });
    return this.get(userId);
  }

  /** Discount preview for the current cart (nothing is stored). */
  async previewCoupon(userId: string, code: string) {
    const cart = await this.get(userId);
    const byOrg = new Map<string, number>();
    for (const l of cart.lines) byOrg.set(l.organizationId, (byOrg.get(l.organizationId) ?? 0) + l.lineTotal);
    const groups = [...byOrg].map(([organizationId, subtotal]) => ({ organizationId, subtotal }));
    const { coupon, total } = await this.coupons.apply(code, groups);
    return { code: coupon.code, kind: coupon.kind, discount: total, subtotal: cart.subtotal, subtotalAfterDiscount: cart.subtotal - total };
  }
}
