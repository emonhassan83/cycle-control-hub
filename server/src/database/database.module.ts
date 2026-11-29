import { Global, Injectable, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel, MongooseModule } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { Env } from '../config/env.js';
import { M, MODEL_SCHEMAS } from './models.js';
import type { Counter } from './models.js';

const PREFIXES = {
  booking: 'CH-R-',
  order: 'CH-O-',
  workOrder: 'CH-W-',
  purchaseOrder: 'CH-PO-',
  invoice: 'CH-INV-',
} as const;
export type ReferenceKind = keyof typeof PREFIXES;

/**
 * Human-readable references from an atomic counter. Unique by construction,
 * unlike the legacy date-based transaction ids (fixes D4).
 */
@Injectable()
export class ReferenceService {
  constructor(@InjectModel(M.Counter) private readonly counters: Model<Counter>) {}

  async next(kind: ReferenceKind): Promise<string> {
    const doc = await this.counters
      .findOneAndUpdate({ _id: kind }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })
      .lean();
    return `${PREFIXES[kind]}${doc!.seq}`;
  }
}

const features = MongooseModule.forFeature(Object.entries(MODEL_SCHEMAS).map(([name, schema]) => ({ name, schema })));

@Global()
@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        uri: config.get('DATABASE_URL', { infer: true }),
        dbName: config.get('MONGODB_DB', { infer: true }),
        // Indexes are built by `npm run seed` / syncIndexes in production, not on every cold start.
        autoIndex: config.get('NODE_ENV', { infer: true }) !== 'production',
        serverSelectionTimeoutMS: 10_000,
        maxPoolSize: 10,
      }),
    }),
    features,
  ],
  providers: [ReferenceService],
  exports: [features, ReferenceService],
})
export class DatabaseModule {}
