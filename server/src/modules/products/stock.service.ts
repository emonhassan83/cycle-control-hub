import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type ClientSession, type Model } from 'mongoose';
import { isoDay } from '../../common/text.js';
import { M } from '../../database/models.js';
import type { Product, StockLevel, StockMovement } from '../../database/models.js';
import { NotificationsService } from '../core/core.module.js';

/* ============================================================================
 * PUBLIC CONTRACT — orders and maintenance depend on these signatures.
 * ========================================================================== */

export interface StockLine {
  organizationId: string;
  branchId: string;
  productId: string;
  quantity: number;
}

export interface StockRef {
  refType: 'order' | 'work_order' | 'purchase_order' | 'manual';
  refId: string;
  actorId?: string;
}

const AVAILABLE = { $subtract: ['$onHand', '$reserved'] };
const oid = (id: string) => new Types.ObjectId(id);
const key = (l: StockLine) => ({ productId: oid(l.productId), branchId: oid(l.branchId), organizationId: oid(l.organizationId) });

/**
 * Per-branch stock with oversell protection (fixes legacy D3). Every change is a single
 * conditional `findOneAndUpdate`; stock is never read and then written back.
 */
@Injectable()
export class StockService {
  private readonly logger = new Logger(StockService.name);

  constructor(
    @InjectModel(M.StockLevel) private readonly levels: Model<StockLevel>,
    @InjectModel(M.StockMovement) private readonly movements: Model<StockMovement>,
    @InjectModel(M.Product) private readonly products: Model<Product>,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Atomically reserves every line (`onHand - reserved >= qty` conditional update).
   * All-or-nothing: if any line can't be reserved, the ones already reserved are released
   * and 409 is thrown naming the product. Pass `session` to join a transaction.
   */
  async reserve(lines: StockLine[], ref: StockRef, session?: ClientSession): Promise<void> {
    const done: StockLine[] = [];
    for (const line of lines) {
      const updated = await this.levels.findOneAndUpdate(
        { ...key(line), $expr: { $gte: [AVAILABLE, line.quantity] } },
        { $inc: { reserved: line.quantity } },
        { session, returnDocument: 'after' },
      );
      if (!updated) {
        // Inside a transaction the abort undoes earlier lines; otherwise undo them by hand.
        if (!session?.inTransaction()) await this.undoReservations(done);
        throw new ConflictException(`Not enough stock for ${await this.productName(line.productId)}`);
      }
      done.push(line);
    }
    await this.record(lines, 'reservation', ref, session);
  }

  /** Payment succeeded: converts reservations into sales (onHand -= qty, reserved -= qty). Idempotency is the caller's job. */
  async commit(lines: StockLine[], ref: StockRef, session?: ClientSession): Promise<void> {
    const after: StockLevel[] = [];
    for (const line of lines) {
      const updated = await this.levels.findOneAndUpdate(
        { ...key(line), reserved: { $gte: line.quantity }, onHand: { $gte: line.quantity } },
        { $inc: { onHand: -line.quantity, reserved: -line.quantity } },
        { session, returnDocument: 'after' },
      );
      if (!updated) throw new ConflictException(`Reservation missing for ${await this.productName(line.productId)}`);
      after.push(updated);
    }
    await this.record(lines, 'sale', ref, session);
    await this.alertLow(after);
  }

  /** Checkout expired/cancelled: releases reservations (reserved -= qty, never below 0). */
  async release(lines: StockLine[], ref: StockRef, session?: ClientSession): Promise<void> {
    for (const line of lines) {
      await this.levels.updateOne(key(line), [{ $set: { reserved: { $max: [0, { $subtract: ['$reserved', line.quantity] }] } } }], { session, updatePipeline: true });
    }
    await this.record(lines, 'release', ref, session);
  }

  /** Direct consumption without a prior reservation (mechanic uses a part). 409 if not enough available. */
  async consume(line: StockLine, ref: StockRef, session?: ClientSession): Promise<void> {
    const updated = await this.levels.findOneAndUpdate(
      { ...key(line), $expr: { $gte: [AVAILABLE, line.quantity] } },
      { $inc: { onHand: -line.quantity } },
      { session, returnDocument: 'after' },
    );
    if (!updated) throw new ConflictException(`Not enough stock for ${await this.productName(line.productId)}`);
    await this.record([line], 'work_order', ref, session);
    await this.alertLow([updated]);
  }

  /** Returns a consumed part to stock (work order line removed). */
  async restock(line: StockLine, ref: StockRef, session?: ClientSession): Promise<void> {
    await this.levels.updateOne(key(line), { $inc: { onHand: line.quantity } }, { session, upsert: true });
    await this.record([line], 'return', ref, session);
  }

  /* ------------------------------------------------------------ internals */

  private async undoReservations(lines: StockLine[]) {
    for (const l of lines) {
      await this.levels.updateOne(key(l), [{ $set: { reserved: { $max: [0, { $subtract: ['$reserved', l.quantity] }] } } }], { updatePipeline: true });
    }
  }

  private async record(lines: StockLine[], type: StockMovement['type'], ref: StockRef, session?: ClientSession) {
    await this.movements.insertMany(
      lines.map((l) => ({
        ...key(l),
        type,
        quantity: l.quantity,
        refType: ref.refType,
        refId: ref.refId,
        actorId: ref.actorId ? oid(ref.actorId) : undefined,
      })),
      { session },
    );
  }

  private async productName(productId: string) {
    const p = await this.products.findById(productId).select('name').lean();
    return p?.name ?? 'this product';
  }

  /** Low-stock alert to the owners, once per product, branch and day. Never fails the stock operation. */
  private async alertLow(levels: StockLevel[]) {
    const today = isoDay(new Date());
    for (const l of levels) {
      if (l.onHand - l.reserved > l.reorderPoint) continue;
      try {
        const name = await this.productName(String(l.productId));
        await this.notifications.notifyOrganization(String(l.organizationId), ['owner'], {
          kind: 'stock',
          title: `Low stock: ${name}`,
          body: `${l.onHand - l.reserved} available at or below the reorder point of ${l.reorderPoint}.`,
          link: '/business/stock',
          dedupeKey: `low-stock:${String(l.productId)}:${String(l.branchId)}:${today}`,
        });
      } catch (err) {
        this.logger.warn(`low-stock alert failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }
}
