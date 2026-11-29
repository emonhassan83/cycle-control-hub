import { Paginated } from '../../common/http.js';
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { oid } from '../../common/http.js';
import { escapeRegex, paginate } from '../../common/pagination.js';
import { assertBranchInScope, found, scope } from '../../common/tenant.js';
import { M } from '../../database/models.js';
import type { Branch, Product, PurchaseOrder, StockLevel, StockMovement, Supplier } from '../../database/models.js';
import { ReferenceService } from '../../database/database.module.js';
import { AuditService } from '../core/core.module.js';
import type {
  AdjustStockDto,
  CreatePurchaseOrderDto,
  CreateSupplierDto,
  MovementQueryDto,
  PurchaseOrderQueryDto,
  ReceivePurchaseOrderDto,
  StockQueryDto,
  UpdateStockLevelDto,
  UpdateSupplierDto,
} from './products.dto.js';
import { PaginationQueryDto } from '../../common/pagination.js';

const OPEN_PO = ['draft', 'ordered', 'partially_received'];
const orgOnly = (t: TenantContext) => scope(t, { branchField: false });

/** Stock levels, movements, suppliers and purchase orders for `/org/*`. */
@Injectable()
export class InventoryService {
  constructor(
    @InjectConnection() private readonly conn: Connection,
    @InjectModel(M.StockLevel) private readonly levels: Model<StockLevel>,
    @InjectModel(M.StockMovement) private readonly movements: Model<StockMovement>,
    @InjectModel(M.Product) private readonly products: Model<Product>,
    @InjectModel(M.Branch) private readonly branches: Model<Branch>,
    @InjectModel(M.Supplier) private readonly suppliers: Model<Supplier>,
    @InjectModel(M.PurchaseOrder) private readonly purchaseOrders: Model<PurchaseOrder>,
    private readonly refs: ReferenceService,
    private readonly audit: AuditService,
  ) {}

  /** Branch must be in the caller's scope AND belong to the organization (owners have no branch list). */
  private async assertBranch(t: TenantContext, branchId: string) {
    assertBranchInScope(t, branchId);
    found(await this.branches.exists({ _id: branchId, organizationId: t.organizationId }), 'Branch');
  }

  /* --------------------------------------------------------------- stock */

  async listStock(t: TenantContext, q: StockQueryDto) {
    const filter: Record<string, unknown> = { ...scope(t) };
    if (q.branchId) {
      assertBranchInScope(t, q.branchId);
      filter.branchId = oid(q.branchId);
    }
    if (q.low) filter.$expr = { $lte: [{ $subtract: ['$onHand', '$reserved'] }, '$reorderPoint'] };
    if (q.q) {
      const rx = new RegExp(escapeRegex(q.q), 'i');
      filter.productId = { $in: await this.products.find({ organizationId: t.organizationId, $or: [{ name: rx }, { sku: rx }] }).distinct('_id') };
    }
    return paginate(this.levels, filter as never, q, {
      sortable: ['onHand', 'reserved', 'reorderPoint', 'updatedAt'],
      defaultSort: { updatedAt: -1 },
      populate: [
        { path: 'productId', select: 'name sku slug media' },
        { path: 'branchId', select: 'name city' },
      ],
    });
  }

  async adjust(t: TenantContext, user: AuthUser, dto: AdjustStockDto) {
    if (dto.delta === 0) throw new BadRequestException('delta must not be zero');
    await this.assertBranch(t, dto.branchId);
    found(await this.products.exists({ _id: dto.productId, organizationId: t.organizationId }), 'Product');

    const key = { productId: oid(dto.productId), branchId: oid(dto.branchId), organizationId: oid(t.organizationId) };
    let level: StockLevel | null;
    if (dto.delta > 0) {
      const apply = () => this.levels.findOneAndUpdate(key, { $inc: { onHand: dto.delta } }, { upsert: true, returnDocument: 'after' }).lean();
      // Two first-time adjustments can race on the unique index; the loser just increments.
      level = await apply().catch((e: { code?: number }) => (e.code === 11000 ? apply() : Promise.reject(e)));
    } else {
      // Never drop below what is already reserved for unpaid orders.
      level = await this.levels
        .findOneAndUpdate({ ...key, $expr: { $gte: [{ $add: ['$onHand', dto.delta] }, '$reserved'] } }, { $inc: { onHand: dto.delta } }, { returnDocument: 'after' })
        .lean();
      if (!level) throw new ConflictException('Not enough unreserved stock for this adjustment');
    }
    await this.movements.create({ ...key, type: 'adjustment', quantity: dto.delta, reason: dto.reason, refType: 'manual', actorId: user.id });
    await this.audit.log({
      actor: user,
      organizationId: t.organizationId,
      action: 'stock.adjust',
      entity: 'StockLevel',
      entityId: String((level as unknown as { _id: unknown })._id),
      data: { productId: dto.productId, branchId: dto.branchId, delta: dto.delta, reason: dto.reason },
    });
    return level;
  }

  async updateLevel(t: TenantContext, user: AuthUser, id: string, dto: UpdateStockLevelDto) {
    const level = found(await this.levels.findOneAndUpdate({ _id: id, ...scope(t) }, dto, { returnDocument: 'after' }).lean(), 'Stock level');
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'stock.update', entity: 'StockLevel', entityId: id, data: { ...dto } });
    return level;
  }

  listMovements(t: TenantContext, q: MovementQueryDto) {
    const filter: Record<string, unknown> = { ...scope(t) };
    if (q.productId) filter.productId = oid(q.productId);
    if (q.branchId) {
      assertBranchInScope(t, q.branchId);
      filter.branchId = oid(q.branchId);
    }
    return paginate(this.movements, filter as never, q, {
      sortable: ['createdAt'],
      defaultSort: { createdAt: -1 },
      populate: [
        { path: 'productId', select: 'name sku' },
        { path: 'branchId', select: 'name city' },
      ],
    });
  }

  /* ----------------------------------------------------------- suppliers */

  async listSuppliers(t: TenantContext, q: PaginationQueryDto) {
    const page = await paginate(this.suppliers, orgOnly(t) as never, q, { sortable: ['name', 'createdAt'], defaultSort: { name: 1 }, searchFields: ['name', 'contact', 'email'] });
    const open = await this.purchaseOrders.aggregate<{ _id: unknown; n: number }>([
      { $match: { ...orgOnly(t), status: { $in: OPEN_PO }, supplierId: { $in: page.data.map((s) => s._id) } } },
      { $group: { _id: '$supplierId', n: { $sum: 1 } } },
    ]);
    const counts = new Map(open.map((o) => [String(o._id), o.n]));
    return new Paginated(page.data.map((s) => ({ ...s, openPOs: counts.get(String(s._id)) ?? 0 })), page.meta);
  }

  async createSupplier(t: TenantContext, user: AuthUser, dto: CreateSupplierDto) {
    const supplier = await this.suppliers.create({ ...dto, organizationId: t.organizationId });
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'supplier.create', entity: 'Supplier', entityId: String(supplier._id) });
    return supplier.toObject();
  }

  async getSupplier(t: TenantContext, id: string) {
    return found(await this.suppliers.findOne({ _id: id, ...orgOnly(t) }).lean(), 'Supplier');
  }

  async updateSupplier(t: TenantContext, user: AuthUser, id: string, dto: UpdateSupplierDto) {
    const supplier = found(await this.suppliers.findOneAndUpdate({ _id: id, ...orgOnly(t) }, dto, { returnDocument: 'after', runValidators: true }).lean(), 'Supplier');
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'supplier.update', entity: 'Supplier', entityId: id, data: { fields: Object.keys(dto) } });
    return supplier;
  }

  async deleteSupplier(t: TenantContext, user: AuthUser, id: string) {
    const supplier = await this.getSupplier(t, id);
    if (await this.purchaseOrders.exists({ supplierId: supplier._id })) throw new ConflictException('Supplier has purchase orders; deactivate it instead');
    await this.suppliers.deleteOne({ _id: id, ...orgOnly(t) });
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'supplier.delete', entity: 'Supplier', entityId: id });
  }

  /* ------------------------------------------------------ purchase orders */

  listPurchaseOrders(t: TenantContext, q: PurchaseOrderQueryDto) {
    const filter: Record<string, unknown> = { ...scope(t) };
    if (q.status) filter.status = q.status;
    if (q.supplierId) filter.supplierId = oid(q.supplierId);
    return paginate(this.purchaseOrders, filter as never, q, {
      sortable: ['createdAt', 'total', 'expectedAt'],
      searchFields: ['number'],
      populate: [{ path: 'supplierId', select: 'name' }, { path: 'branchId', select: 'name city' }],
    });
  }

  async getPurchaseOrder(t: TenantContext, id: string) {
    return found(
      await this.purchaseOrders.findOne({ _id: id, ...scope(t) }).populate('supplierId', 'name email').populate('branchId', 'name city').lean(),
      'Purchase order',
    );
  }

  async createPurchaseOrder(t: TenantContext, user: AuthUser, dto: CreatePurchaseOrderDto) {
    await this.assertBranch(t, dto.branchId);
    found(await this.suppliers.exists({ _id: dto.supplierId, ...orgOnly(t) }), 'Supplier');
    const ids = [...new Set(dto.lines.map((l) => l.productId))];
    if (!ids.length || ids.length !== dto.lines.length) throw new BadRequestException('Lines must list each product once');
    const products = await this.products.find({ _id: { $in: ids }, ...orgOnly(t) }).select('name').lean();
    if (products.length !== ids.length) throw new BadRequestException('Unknown product in lines');
    const names = new Map(products.map((p) => [String(p._id), p.name]));
    const lines = dto.lines.map((l) => ({ productId: oid(l.productId), name: names.get(l.productId), quantity: l.quantity, unitCost: l.unitCost, received: 0 }));
    const po = await this.purchaseOrders.create({
      organizationId: t.organizationId,
      branchId: dto.branchId,
      supplierId: dto.supplierId,
      number: await this.refs.next('purchaseOrder'),
      lines,
      total: lines.reduce((s, l) => s + l.quantity * l.unitCost, 0),
      expectedAt: dto.expectedAt ? new Date(dto.expectedAt) : null,
      createdBy: user.id,
    });
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'purchase_order.create', entity: 'PurchaseOrder', entityId: String(po._id) });
    return po.toObject();
  }

  async placePurchaseOrder(t: TenantContext, user: AuthUser, id: string) {
    const po = await this.purchaseOrders
      .findOneAndUpdate({ _id: id, ...scope(t), status: 'draft' }, { status: 'ordered', orderedAt: new Date() }, { returnDocument: 'after' })
      .lean();
    if (!po) await this.explainMiss(t, id, 'Only draft purchase orders can be ordered');
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'purchase_order.order', entity: 'PurchaseOrder', entityId: id });
    return po;
  }

  async cancelPurchaseOrder(t: TenantContext, user: AuthUser, id: string) {
    const po = await this.purchaseOrders
      .findOneAndUpdate({ _id: id, ...scope(t), status: { $in: ['draft', 'ordered'] } }, { status: 'cancelled' }, { returnDocument: 'after' })
      .lean();
    if (!po) await this.explainMiss(t, id, 'Only draft or ordered purchase orders can be cancelled');
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'purchase_order.cancel', entity: 'PurchaseOrder', entityId: id });
    return po;
  }

  /** 404 when the PO is not visible to the caller, otherwise 409 with the reason. */
  private async explainMiss(t: TenantContext, id: string, message: string): Promise<never> {
    found(await this.purchaseOrders.exists({ _id: id, ...scope(t) }), 'Purchase order');
    throw new ConflictException(message);
  }

  /** Books received quantities into stock (upserting the branch level) in one transaction. */
  async receivePurchaseOrder(t: TenantContext, user: AuthUser, id: string, dto: ReceivePurchaseOrderDto) {
    const result = await this.conn.transaction(async (session) => {
      const po = found(await this.purchaseOrders.findOne({ _id: id, ...scope(t) }, null, { session }).lean(), 'Purchase order');
      if (po.status !== 'ordered' && po.status !== 'partially_received') throw new ConflictException('Only ordered purchase orders can be received');

      const received = new Map<string, number>();
      for (const l of dto.lines) received.set(l.productId, (received.get(l.productId) ?? 0) + l.quantity);
      const lines = po.lines.map((l) => {
        const qty = received.get(String(l.productId)) ?? 0;
        received.delete(String(l.productId));
        if (l.received + qty > l.quantity) throw new BadRequestException(`Cannot receive more than ordered for ${l.name ?? 'a line'}`);
        return { ...l, received: l.received + qty, delta: qty };
      });
      if (received.size) throw new BadRequestException('Unknown product in lines');
      if (lines.every((l) => l.delta === 0)) throw new BadRequestException('Nothing to receive');

      const complete = lines.every((l) => l.received >= l.quantity);
      // `updatedAt` guards against a concurrent receipt of the same order.
      const updated = await this.purchaseOrders.findOneAndUpdate(
        { _id: id, ...scope(t), status: po.status, updatedAt: po.updatedAt },
        { lines: lines.map(({ delta: _d, ...l }) => l), status: complete ? 'received' : 'partially_received', receivedAt: complete ? new Date() : null },
        { returnDocument: 'after', session },
      ).lean();
      if (!updated) throw new ConflictException('Purchase order changed, try again');

      for (const l of lines.filter((x) => x.delta > 0)) {
        const key = { productId: l.productId, branchId: po.branchId, organizationId: po.organizationId };
        await this.levels.updateOne(key, { $inc: { onHand: l.delta } }, { upsert: true, session });
        await this.movements.create([{ ...key, type: 'receipt', quantity: l.delta, refType: 'purchase_order', refId: id, actorId: user.id }], { session });
      }
      return updated;
    });
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'purchase_order.receive', entity: 'PurchaseOrder', entityId: id, data: { lines: dto.lines } });
    return result;
  }
}
