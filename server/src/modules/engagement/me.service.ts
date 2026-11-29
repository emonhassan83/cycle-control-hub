import { Injectable, NotFoundException, type OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { AuthUser } from '../../common/access.js';
import { paginate } from '../../common/pagination.js';
import { found } from '../../common/tenant.js';
import { M } from '../../database/models.js';
import type { GarageVehicle, Listing, Notification, Product, RentalRate, VehicleModel, WishlistItem } from '../../database/models.js';
import { CronRegistry, NotificationsService } from '../core/core.module.js';
import type {
  AddWishlistDto,
  CreateGarageVehicleDto,
  NotificationQueryDto,
  UpdateGarageVehicleDto,
  UpdateWishlistDto,
} from './engagement.dto.js';

interface LivePrice {
  title: string;
  slug: string | null;
  media: string | null;
  /** Cents; for models this is the lowest daily rental rate. */
  price: number | null;
  available: boolean;
}

const modelTitle = (m: Pick<VehicleModel, 'year' | 'make' | 'model'>) => `${m.year} ${m.make} ${m.model}`;

/** Wishlist, garage and notification inbox of the signed-in user (always filtered by their own id). */
@Injectable()
export class MeService implements OnModuleInit {
  constructor(
    @InjectModel(M.WishlistItem) private readonly wishlist: Model<WishlistItem>,
    @InjectModel(M.GarageVehicle) private readonly garage: Model<GarageVehicle>,
    @InjectModel(M.Notification) private readonly notifications: Model<Notification>,
    @InjectModel(M.Product) private readonly products: Model<Product>,
    @InjectModel(M.Listing) private readonly listings: Model<Listing>,
    @InjectModel(M.VehicleModel) private readonly models: Model<VehicleModel>,
    @InjectModel(M.RentalRate) private readonly rates: Model<RentalRate>,
    private readonly notifier: NotificationsService,
    private readonly cron: CronRegistry,
  ) {}

  onModuleInit() {
    this.cron.register('engagement.price-alerts', () => this.sendPriceAlerts());
  }

  /* ------------------------------------------------------------- wishlist */

  async listWishlist(user: AuthUser) {
    const items = await this.wishlist.find({ userId: user.id }).sort({ createdAt: -1 }).lean();
    const live = await this.livePrices(items);
    return items.map((i) => ({ ...i, userId: undefined, ...(live.get(`${i.kind}:${i.refId}`) ?? { title: null, slug: null, media: null, price: null, available: false }) }));
  }

  async addWishlist(user: AuthUser, dto: AddWishlistDto) {
    const target = (await this.livePrices([{ kind: dto.kind, refId: dto.refId }])).get(`${dto.kind}:${dto.refId}`);
    if (!target) throw new NotFoundException('Item not found');
    // The filter's equality fields seed the inserted document; only touch the alert when it was sent.
    const update = dto.alertBelow === undefined ? { $setOnInsert: { alertBelow: null } } : { $set: { alertBelow: dto.alertBelow, lastNotifiedPrice: null } };
    const item = await this.wishlist.findOneAndUpdate({ userId: user.id, kind: dto.kind, refId: dto.refId }, update, { upsert: true, returnDocument: 'after' }).lean();
    return { ...item, userId: undefined, ...target };
  }

  async updateWishlist(user: AuthUser, id: string, dto: UpdateWishlistDto) {
    return found(
      await this.wishlist.findOneAndUpdate({ _id: id, userId: user.id }, { alertBelow: dto.alertBelow ?? null, lastNotifiedPrice: null }, { returnDocument: 'after' }).lean(),
      'Wishlist item',
    );
  }

  async removeWishlist(user: AuthUser, id: string) {
    found(await this.wishlist.findOneAndDelete({ _id: id, userId: user.id }).lean(), 'Wishlist item');
    return { deleted: true };
  }

  /** Current title and price for wishlist references, keyed `kind:refId`. Missing references are absent. */
  private async livePrices(items: Pick<WishlistItem, 'kind' | 'refId'>[]) {
    const ids = (kind: string) => items.filter((i) => i.kind === kind).map((i) => i.refId);
    const [products, listings, models] = await Promise.all([
      this.products.find({ _id: { $in: ids('product') } }).select('name slug price media status').lean(),
      this.listings.find({ _id: { $in: ids('listing') } }).select('modelId slug price media status').lean(),
      this.models.find({ _id: { $in: ids('model') } }).select('make model year slug media').lean(),
    ]);
    const listingModels = await this.models.find({ _id: { $in: listings.map((l) => l.modelId) } }).select('make model year').lean();
    const rates = await this.rates.aggregate<{ _id: unknown; from: number }>([
      { $match: { modelId: { $in: models.map((m) => m._id) }, active: true } },
      { $group: { _id: '$modelId', from: { $min: '$dailyRate' } } },
    ]);

    const out = new Map<string, LivePrice>();
    for (const p of products) {
      out.set(`product:${String(p._id)}`, { title: p.name, slug: p.slug, media: p.media ?? null, price: p.price, available: p.status === 'active' });
    }
    for (const l of listings) {
      const m = listingModels.find((x) => String(x._id) === String(l.modelId));
      out.set(`listing:${String(l._id)}`, { title: m ? modelTitle(m) : 'Motorcycle', slug: l.slug, media: l.media ?? null, price: l.price, available: l.status === 'active' });
    }
    for (const m of models) {
      const from = rates.find((r) => String(r._id) === String(m._id))?.from ?? null;
      out.set(`model:${String(m._id)}`, { title: modelTitle(m), slug: m.slug, media: m.media ?? null, price: from, available: from !== null });
    }
    return out;
  }

  /** Daily sweep: notify once per distinct price that is at or below the alert threshold. */
  async sendPriceAlerts(): Promise<number> {
    const items = await this.wishlist.find({ alertBelow: { $ne: null }, kind: { $in: ['product', 'listing'] } }).lean();
    if (!items.length) return 0;
    const live = await this.livePrices(items);
    let sent = 0;
    for (const item of items) {
      const current = live.get(`${item.kind}:${item.refId}`);
      if (!current?.available || current.price === null || item.alertBelow == null) continue;
      if (current.price > item.alertBelow || item.lastNotifiedPrice === current.price) continue;
      await this.notifier.notify({
        userId: String(item.userId),
        kind: 'system',
        title: `Price drop: ${current.title}`,
        body: `Now $${(current.price / 100).toFixed(2)}, at or below your alert of $${(item.alertBelow / 100).toFixed(2)}.`,
        link: item.kind === 'product' ? `/parts/${current.slug}` : `/motorcycles/${current.slug}`,
        email: true,
        dedupeKey: `price-alert:${String(item._id)}:${current.price}`,
      });
      await this.wishlist.updateOne({ _id: item._id }, { lastNotifiedPrice: current.price });
      sent++;
    }
    return sent;
  }

  /* --------------------------------------------------------------- garage */

  listGarage(user: AuthUser) {
    return this.garage.find({ customerId: user.id }).sort({ isPrimary: -1, createdAt: 1 }).lean();
  }

  async addVehicle(user: AuthUser, dto: CreateGarageVehicleDto) {
    const first = !(await this.garage.exists({ customerId: user.id }));
    const isPrimary = dto.isPrimary ?? first;
    const vehicle = await this.garage.create({ ...dto, makeSlug: dto.makeSlug.toLowerCase(), isPrimary, customerId: user.id });
    if (isPrimary) await this.garage.updateMany({ customerId: user.id, _id: { $ne: vehicle._id } }, { isPrimary: false });
    return vehicle.toObject();
  }

  async updateVehicle(user: AuthUser, id: string, dto: UpdateGarageVehicleDto) {
    const patch = { ...dto, ...(dto.makeSlug ? { makeSlug: dto.makeSlug.toLowerCase() } : {}) };
    const vehicle = found(await this.garage.findOneAndUpdate({ _id: id, customerId: user.id }, patch, { returnDocument: 'after', runValidators: true }).lean(), 'Vehicle');
    if (dto.isPrimary) await this.garage.updateMany({ customerId: user.id, _id: { $ne: vehicle._id } }, { isPrimary: false });
    return vehicle;
  }

  async removeVehicle(user: AuthUser, id: string) {
    found(await this.garage.findOneAndDelete({ _id: id, customerId: user.id }).lean(), 'Vehicle');
    return { deleted: true };
  }

  /* -------------------------------------------------------- notifications */

  listNotifications(user: AuthUser, q: NotificationQueryDto) {
    return paginate(this.notifications, { userId: user.id, ...(q.unread ? { readAt: null } : {}) }, q, { select: '-dedupeKey -emailedAt' });
  }

  async unreadCount(user: AuthUser) {
    return { count: await this.notifications.countDocuments({ userId: user.id, readAt: null }) };
  }

  async markRead(user: AuthUser, id: string) {
    return found(
      await this.notifications.findOneAndUpdate({ _id: id, userId: user.id }, [{ $set: { readAt: { $ifNull: ['$readAt', new Date()] } } }], { returnDocument: 'after', updatePipeline: true }).select('-dedupeKey -emailedAt').lean(),
      'Notification',
    );
  }

  async markAllRead(user: AuthUser) {
    const res = await this.notifications.updateMany({ userId: user.id, readAt: null }, { readAt: new Date() });
    return { updated: res.modifiedCount };
  }
}
