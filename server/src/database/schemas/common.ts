import { Schema } from 'mongoose';

export const { ObjectId } = Schema.Types;

/** Timestamps on, no `__v` in output. The response interceptor maps `_id` → `id`. */
export const baseOptions = { timestamps: true, versionKey: false } as const;

export const ref = (model: string, required = true) => ({ type: ObjectId, ref: model, required });

export const MEDIA = { type: String, default: null };

/** Cloudinary-hosted image or document. */
export const assetSchema = new Schema(
  { url: { type: String, required: true }, publicId: String, kind: { type: String, default: 'image' } },
  { _id: false },
);

export const addressSchema = new Schema(
  {
    line1: { type: String, required: true },
    line2: String,
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, default: 'US' },
  },
  { _id: false },
);

export const CATEGORIES = ['adventure', 'touring', 'cruiser', 'sport', 'naked', 'scrambler', 'dual-sport', 'electric'] as const;
export const CONDITIONS = ['new', 'used', 'certified'] as const;
export const INSURANCE_TIERS = ['basic', 'premium'] as const;
