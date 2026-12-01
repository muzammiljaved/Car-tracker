/**
 * Data shapes for the whole app.
 *
 * Each shape is written once as a Zod schema. From it we get:
 *  1. a runtime check (config files and saved data are validated when loaded), and
 *  2. a TypeScript type via `z.infer`, so types and checks can never drift apart.
 */
import { z } from 'zod';

/** ISO calendar date, e.g. "2026-11-04". */
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');
/** Calendar month, e.g. "2025-01" (used when only the month is known). */
export const isoMonth = z.string().regex(/^\d{4}-\d{2}$/, 'Expected YYYY-MM');

const miles = z.number().int().nonnegative();
const positiveInt = z.number().int().positive();

// ---------------------------------------------------------------------------
// Service types: the shared vocabulary for "what was done to the car".
// Schedule items say which service types complete them; log entries pick one.
// ---------------------------------------------------------------------------

export const SERVICE_TYPES = {
  'oil-change': 'Oil change & filter',
  'tire-rotation': 'Tire rotation',
  'multi-point-inspection': 'Multi-point inspection',
  'engine-air-filter': 'Engine air filter',
  'cabin-air-filter': 'Cabin air filter',
  'fuel-additive': 'Fuel system additive',
  'brake-pads': 'Brake pads / rotors',
  'brake-fluid': 'Brake fluid replacement',
  'spark-plugs': 'Spark plugs',
  coolant: 'Engine coolant',
  'drive-belt-inspection': 'Drive belt inspection',
  'intercooler-hose-inspection': 'Intercooler hose inspection',
  battery: 'Battery',
  'wiper-blades': 'Wiper blades',
  'wheel-alignment': 'Wheel alignment',
  'new-tires': 'New tires',
  other: 'Other',
} as const;

export type ServiceTypeId = keyof typeof SERVICE_TYPES;
export const serviceTypeId = z.enum(
  Object.keys(SERVICE_TYPES) as [ServiceTypeId, ...ServiceTypeId[]],
);

// ---------------------------------------------------------------------------
// Car model: facts shared by every car of this make/model/year/trim.
// ---------------------------------------------------------------------------

export const carModelSchema = z.object({
  id: z.string(),
  year: positiveInt,
  make: z.string(),
  model: z.string(),
  trim: z.string(),
  engine: z.object({
    name: z.string(),
    displacementL: z.number().positive(),
    aspiration: z.enum(['turbocharged', 'naturally-aspirated', 'supercharged', 'electric']),
    horsepower: positiveInt,
    horsepowerRpm: positiveInt.optional(),
    torqueLbFt: positiveInt,
    torqueRpm: z.string().optional(),
  }),
  transmission: z.string(),
  drivetrain: z.enum(['FWD', 'RWD', 'AWD', '4WD']),
  curbWeightLb: positiveInt.optional(),
  specSources: z.array(z.string().url()),
});
export type CarModel = z.infer<typeof carModelSchema>;

/**
 * One line of the maintenance schedule.
 *
 * How "next due" is worked out (see domain/maintenance.ts):
 *  - Never done and `firstAt*` given -> due at firstAtMi / firstAtMonths after delivery.
 *  - Otherwise -> due `interval*` after the last time it was done (or after delivery).
 *  - Whichever of miles or months comes first wins.
 *  - `remindAtMi` (miles since last done) sets a custom "due soon" point;
 *    without it, "due soon" starts once 80% of the interval is used.
 */
export const scheduleItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  action: z.enum(['replace', 'inspect', 'rotate', 'add', 'none']),
  intervalMi: positiveInt.optional(),
  intervalMonths: positiveInt.optional(),
  firstAtMi: positiveInt.optional(),
  firstAtMonths: positiveInt.optional(),
  remindAtMi: positiveInt.optional(),
  /** Logging any of these service types counts as doing this item. */
  completedBy: z.array(serviceTypeId),
  notes: z.string().optional(),
  /**
   * Service types the *owner* assumes also cover this item (e.g. a dealer
   * multi-point inspection probably includes a hose check, but the invoice
   * doesn't itemize it). Filled in from the vehicle's `assumedCoverage`.
   */
  assumedCompletedBy: z.array(serviceTypeId).optional(),
  assumptionNote: z.string().optional(),
});
export type ScheduleItem = z.infer<typeof scheduleItemSchema>;

export const maintenanceScheduleSchema = z.object({
  modelId: z.string(),
  name: z.string(),
  source: z.string(),
  items: z.array(scheduleItemSchema),
});
export type MaintenanceSchedule = z.infer<typeof maintenanceScheduleSchema>;

/**
 * The interval fields an owner is allowed to change for their own car.
 * A number replaces the factory value, `null` means "no limit of this kind",
 * and a missing field keeps the factory value. (`null` is needed because
 * JSON can't store `undefined`: it would silently vanish on save.)
 */
const overrideValue = positiveInt.nullable().optional();
export const scheduleOverrideSchema = z.object({
  intervalMi: overrideValue,
  intervalMonths: overrideValue,
  firstAtMi: overrideValue,
  firstAtMonths: overrideValue,
  remindAtMi: overrideValue,
});
export type ScheduleOverride = z.infer<typeof scheduleOverrideSchema>;

/** "I assume these services also took care of this item", with the reason shown in the UI. */
export const assumedCoverageSchema = z.object({
  serviceTypes: z.array(serviceTypeId).min(1),
  note: z.string(),
});
export type AssumedCoverage = z.infer<typeof assumedCoverageSchema>;

// ---------------------------------------------------------------------------
// Vehicle: one specific car that someone owns.
// ---------------------------------------------------------------------------

export const vehicleNoteSchema = z.object({
  kind: z.enum(['info', 'warning', 'ask-dealer']),
  text: z.string(),
});
export type VehicleNote = z.infer<typeof vehicleNoteSchema>;

export const vehicleSchema = z.object({
  id: z.string(),
  modelId: z.string(),
  nickname: z.string(),
  color: z.object({ name: z.string(), hex: z.string().regex(/^#[0-9a-fA-F]{6}$/) }),
  deliveredMonth: isoMonth,
  /** Odometer reading to start from before the owner enters a newer one. */
  startingMileage: z.object({ mileage: miles, asOf: isoDate }),
  freeMaintenance: z
    .object({
      untilMi: miles,
      untilDate: isoDate,
      covers: z.array(serviceTypeId),
    })
    .optional(),
  /** The owner's own intervals, keyed by schedule item id. */
  scheduleOverrides: z.record(scheduleOverrideSchema),
  /** Items the owner counts as done by other services, keyed by schedule item id. */
  assumedCoverage: z.record(assumedCoverageSchema).default({}),
  /** Path to a .glb model in /public, or null to use the built-in 3D shape. */
  model3d: z.object({
    glbUrl: z.string().nullable(),
    /** Degrees to turn the model if its front doesn't face the default direction. */
    rotationYDeg: z.number().optional(),
  }),
  notes: z.array(vehicleNoteSchema),
});
export type Vehicle = z.infer<typeof vehicleSchema>;

// ---------------------------------------------------------------------------
// Service log
// ---------------------------------------------------------------------------

export const serviceRecordSchema = z.object({
  id: z.string(),
  date: isoDate,
  mileage: miles,
  type: serviceTypeId,
  provider: z.enum(['dealer', 'shop', 'diy']),
  /** null = cost not recorded (different from a free service, which is 0). */
  costUsd: z.number().nonnegative().nullable(),
  notes: z.string().optional(),
});
export type ServiceRecord = z.infer<typeof serviceRecordSchema>;

// ---------------------------------------------------------------------------
// Odometer readings
// ---------------------------------------------------------------------------

/** One odometer reading the owner typed in (e.g. from the Home page mileage box). */
export const mileageReadingSchema = z.object({
  id: z.string(),
  date: isoDate,
  mileage: miles,
});
export type MileageReading = z.infer<typeof mileageReadingSchema>;

// ---------------------------------------------------------------------------
// Recommendations ("recommended but not performed" on an invoice)
// ---------------------------------------------------------------------------

export const recommendationSchema = z.object({
  id: z.string(),
  date: isoDate,
  mileage: miles,
  description: z.string().trim().min(1),
  serviceType: serviceTypeId.optional(),
  status: z.enum(['open', 'done', 'dismissed']),
});
export type Recommendation = z.infer<typeof recommendationSchema>;

// ---------------------------------------------------------------------------
// Visit draft: what the "Log a visit" form edits before saving.
// Filled in by hand, or (step 7) pre-filled by AI from an invoice photo.
// Deliberately has no fields for names, addresses, phone numbers or VINs.
// ---------------------------------------------------------------------------

export const visitServiceLineSchema = z.object({
  type: serviceTypeId,
  costUsd: z.number().nonnegative().nullable(),
  notes: z.string().optional(),
});
export type VisitServiceLine = z.infer<typeof visitServiceLineSchema>;

export const visitDraftSchema = z.object({
  date: isoDate,
  mileage: miles,
  provider: serviceRecordSchema.shape.provider,
  services: z.array(visitServiceLineSchema).min(1, 'Add at least one service'),
  recommendations: z.array(
    z.object({ description: z.string().trim().min(1), serviceType: serviceTypeId.optional() }),
  ),
});
export type VisitDraft = z.infer<typeof visitDraftSchema>;

// ---------------------------------------------------------------------------
// Wishlist
// ---------------------------------------------------------------------------

/**
 * A web link the user typed. Only http(s): `javascript:` URLs are valid URLs
 * too, and rendering one as a link would let a click run code.
 */
export const webUrl = z
  .string()
  .trim()
  .url('Enter a full link starting with https://')
  .refine((value) => /^https?:\/\//i.test(value), 'Only http:// or https:// links are allowed');

export const WISHLIST_CATEGORIES = {
  cosmetics: 'Cosmetics',
  cleaning: 'Cleaning',
  performance: 'Performance',
} as const;
export type WishlistCategory = keyof typeof WISHLIST_CATEGORIES;

/** Named spots on the car where a mod's 3D hotspot appears (step 10). */
export const CAR_PLACEMENTS = {
  'exterior-front': 'Front of car',
  'exterior-rear': 'Rear of car',
  'exterior-side': 'Side of car',
  wheels: 'Wheels',
  'engine-bay': 'Engine bay',
  'interior-roof': 'Interior roof',
  'interior-dash': 'Dashboard',
  'interior-cabin': 'Cabin',
  trunk: 'Trunk',
} as const;
export type CarPlacement = keyof typeof CAR_PLACEMENTS;

export const wishlistItemSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1, 'Give it a name'),
  category: z.enum(Object.keys(WISHLIST_CATEGORIES) as [WishlistCategory, ...WishlistCategory[]]),
  priceUsd: z.number().nonnegative(),
  url: webUrl.optional(),
  notes: z.string().optional(),
  /** wishlist -> bought -> installed. "Bought" on the checkbox means bought or installed. */
  status: z.enum(['wishlist', 'bought', 'installed']),
  /** Counted in Finances on this date. */
  boughtDate: isoDate.optional(),
  installedDate: isoDate.optional(),
  createdDate: isoDate,
  // --- For the interactive 3D garage (step 10) ---
  photoUrl: webUrl.optional(),
  placement: z.enum(Object.keys(CAR_PLACEMENTS) as [CarPlacement, ...CarPlacement[]]).optional(),
  effect: z
    .object({
      kind: z.enum(['glow', 'starlight']),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    })
    .optional(),
});
export type WishlistItem = z.infer<typeof wishlistItemSchema>;
