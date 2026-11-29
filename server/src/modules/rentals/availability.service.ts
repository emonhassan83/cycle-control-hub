import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type ClientSession, type Model } from 'mongoose';
import { M } from '../../database/models.js';
import type { InventoryUnit, UnitDayLock } from '../../database/models.js';
import type { Lean } from '../../common/pagination.js';

type Id = string | Types.ObjectId;

/** Unit statuses that can never take a rental (other statuses may be free on future days). */
export const NON_RENTABLE_STATUSES = ['sold', 'retired', 'maintenance'] as const;

export const isDuplicateKey = (err: unknown): boolean => {
  const e = err as { code?: number; writeErrors?: { code?: number; err?: { code?: number } }[] } | null;
  return e?.code === 11000 || !!e?.writeErrors?.some((w) => w.code === 11000 || w.err?.code === 11000);
};

/** Locks that still block a day: confirmed (no expiry) or an unpaid hold that has not expired yet. */
export const liveLock = (now = new Date()) => ({ $or: [{ expiresAt: null }, { expiresAt: { $gte: now } }] });

/**
 * Rental fleet and day-lock bookkeeping shared by search, booking and staff flows.
 * One UnitDayLock per unit per day (unique index) is the only double-booking guard.
 */
@Injectable()
export class RentalAvailability {
  constructor(
    @InjectModel(M.InventoryUnit) private readonly units: Model<InventoryUnit>,
    @InjectModel(M.UnitDayLock) private readonly locks: Model<UnitDayLock>,
  ) {}

  /** Units of a model at a branch that may be rented. */
  fleetFilter(branchId: Id, modelId: Id): Record<string, unknown> {
    return {
      branchId: new Types.ObjectId(String(branchId)),
      modelId: new Types.ObjectId(String(modelId)),
      purpose: { $in: ['rental', 'both'] },
      status: { $nin: NON_RENTABLE_STATUSES },
    };
  }

  fleet(branchId: Id, modelId: Id, session?: ClientSession): Promise<Lean<InventoryUnit>[]> {
    return this.units.find(this.fleetFilter(branchId, modelId)).sort({ mileage: 1, _id: 1 }).session(session ?? null).lean() as Promise<Lean<InventoryUnit>[]>;
  }

  /** Ids of the given units holding a live lock on any of `days`. */
  async lockedUnitIds(unitIds: Id[], days: string[], session?: ClientSession): Promise<Set<string>> {
    if (unitIds.length === 0 || days.length === 0) return new Set();
    const ids = await this.locks.distinct('unitId', { unitId: { $in: unitIds }, day: { $in: days }, ...liveLock() }).session(session ?? null);
    return new Set(ids.map(String));
  }

  /** Per-day count of units (from `unitIds`) holding a live lock. */
  async lockedPerDay(unitIds: Id[], days: string[]): Promise<Map<string, number>> {
    const out = new Map<string, number>();
    if (unitIds.length === 0 || days.length === 0) return out;
    const rows = await this.locks.find({ unitId: { $in: unitIds }, day: { $in: days }, ...liveLock() }).select('day').lean();
    for (const r of rows) out.set(r.day, (out.get(r.day) ?? 0) + 1);
    return out;
  }

  insertLocks(
    input: { unitId: Id; bookingId: Id; organizationId: Id; days: string[]; expiresAt: Date | null },
    session: ClientSession,
  ) {
    const docs = input.days.map((day) => ({
      unitId: input.unitId,
      day,
      bookingId: input.bookingId,
      organizationId: input.organizationId,
      expiresAt: input.expiresAt,
    }));
    return this.locks.insertMany(docs, { session });
  }

  /** Clears the expiry on a booking's locks (payment received). Returns how many locks it still has. */
  async makePermanent(bookingId: Id, session: ClientSession): Promise<number> {
    const res = await this.locks.updateMany({ bookingId }, { expiresAt: null }, { session });
    return res.matchedCount;
  }

  deleteBookingLocks(bookingId: Id, session?: ClientSession, fromDay?: string) {
    const filter: Record<string, unknown> = { bookingId: new Types.ObjectId(String(bookingId)) };
    if (fromDay) filter.day = { $gte: fromDay };
    return this.locks.deleteMany(filter, { session });
  }

  /**
   * The TTL monitor removes expired holds only about once a minute, so a duplicate-key error
   * may come from a lock that is already dead. Delete those and report whether any were found.
   */
  async purgeExpired(unitId: Id, days: string[], session?: ClientSession): Promise<boolean> {
    const res = await this.locks.deleteMany({ unitId, day: { $in: days }, expiresAt: { $lt: new Date() } }, { session });
    return res.deletedCount > 0;
  }

  /**
   * Runs `attempt` (a transaction that inserts locks for `unitId`); on a duplicate key caused only
   * by expired locks it purges them and retries once. Returns false when the unit is taken.
   */
  async withLockRetry(unitId: Id, days: string[], attempt: () => Promise<unknown>): Promise<boolean> {
    for (let i = 0; i < 2; i++) {
      try {
        await attempt();
        return true;
      } catch (err) {
        if (!isDuplicateKey(err)) throw err;
        if (i > 0 || !(await this.purgeExpired(unitId, days))) return false;
      }
    }
    return false;
  }
}
