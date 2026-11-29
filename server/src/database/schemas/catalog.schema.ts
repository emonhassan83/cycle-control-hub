import { Schema, type InferSchemaType } from 'mongoose';
import { baseOptions, CATEGORIES, ref } from './common.js';

/** Motorcycle manufacturer (platform catalog, managed by super admins). */
export const MakeSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true },
    country: String,
    active: { type: Boolean, default: true },
  },
  baseOptions,
);
MakeSchema.index({ slug: 1 }, { unique: true });
export type Make = InferSchemaType<typeof MakeSchema>;

/** A motorcycle model for one model year (the unit fleets, listings and rates point at). */
export const VehicleModelSchema = new Schema(
  {
    makeId: ref('Make'),
    make: { type: String, required: true },
    makeSlug: { type: String, required: true },
    model: { type: String, required: true },
    year: { type: Number, required: true, min: 1950, max: 2100 },
    slug: { type: String, required: true, lowercase: true },
    category: { type: String, enum: CATEGORIES, required: true },
    tagline: { type: String, default: '' },
    description: { type: String, default: '' },
    highlights: { type: [String], default: [] },
    specs: {
      engine: String,
      displacementCc: Number,
      powerHp: Number,
      torqueNm: Number,
      wetWeightKg: Number,
      seatHeightMm: Number,
      fuelCapacityL: Number,
      transmission: String,
      abs: Boolean,
      cruiseControl: Boolean,
      riderModes: Number,
    },
    color: { type: String, default: '' },
    media: { type: String, default: null },
    active: { type: Boolean, default: true },
  },
  baseOptions,
);
VehicleModelSchema.index({ slug: 1 }, { unique: true });
VehicleModelSchema.index({ makeSlug: 1, model: 1, year: 1 }, { unique: true });
VehicleModelSchema.index({ category: 1 });
export type VehicleModel = InferSchemaType<typeof VehicleModelSchema>;

export const CategorySchema = new Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, lowercase: true },
    group: { type: String, enum: ['parts', 'gear', 'accessories'], required: true },
    icon: { type: String, default: 'wrench' },
    sort: { type: Number, default: 0 },
  },
  baseOptions,
);
CategorySchema.index({ slug: 1 }, { unique: true });
export type Category = InferSchemaType<typeof CategorySchema>;

export const BrandSchema = new Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, lowercase: true },
    tagline: { type: String, default: '' },
  },
  baseOptions,
);
BrandSchema.index({ slug: 1 }, { unique: true });
export type Brand = InferSchemaType<typeof BrandSchema>;

/** Guided riding experience offered by an organization from a start branch. */
export const ExperienceSchema = new Schema(
  {
    organizationId: ref('Organization'),
    startBranchId: ref('Branch'),
    name: { type: String, required: true },
    slug: { type: String, required: true, lowercase: true },
    region: { type: String, default: '' },
    days: { type: Number, required: true, min: 1 },
    distanceMi: { type: Number, default: 0 },
    difficulty: { type: String, enum: ['easy', 'moderate', 'challenging'], default: 'moderate' },
    priceFrom: { type: Number, required: true, min: 0 },
    summary: { type: String, default: '' },
    highlights: { type: [String], default: [] },
    media: { type: String, default: null },
    active: { type: Boolean, default: true },
  },
  baseOptions,
);
ExperienceSchema.index({ slug: 1 }, { unique: true });
ExperienceSchema.index({ organizationId: 1 });
export type Experience = InferSchemaType<typeof ExperienceSchema>;
