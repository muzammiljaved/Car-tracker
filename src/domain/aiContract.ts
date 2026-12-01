/**
 * The request and response shapes for the AI endpoints, shared by the browser
 * and the serverless functions. Both sides validate with these, so a bad
 * request never reaches the AI and a bad AI answer never reaches the page.
 *
 * Note the ".js" in the import below: the serverless functions run as native
 * ES modules on Node, which need file extensions. TypeScript maps it to schemas.ts.
 */
import { z } from 'zod';
import { carModelSchema, serviceTypeId, visitDraftSchema } from './schemas.js';

// ---------------------------------------------------------------------------
// Mod advisor
// ---------------------------------------------------------------------------

export const advisorRequestSchema = z.object({
  question: z.string().trim().min(3, 'Ask a question').max(500, 'Keep it under 500 characters'),
  car: carModelSchema.pick({
    year: true,
    make: true,
    model: true,
    trim: true,
    engine: true,
    transmission: true,
    drivetrain: true,
    curbWeightLb: true,
  }),
  /** Mods already bought or installed, so the answer can take them into account. */
  ownedMods: z.array(z.string().max(100)).max(30).default([]),
});
export type AdvisorRequest = z.input<typeof advisorRequestSchema>;

const range = z
  .object({ min: z.number(), max: z.number() })
  .refine((r) => r.min <= r.max, 'min must not be above max');
export type Range = z.infer<typeof range>;

export const advisorAnswerSchema = z.object({
  /** Short name for the part, used for "Add to wishlist". */
  partName: z.string().min(1).max(80),
  category: z.enum(['cosmetics', 'cleaning', 'performance']),
  summary: z.string().min(1).max(1200),
  horsepowerGain: range.nullable(),
  torqueGainLbFt: range.nullable(),
  costUsd: range.nullable(),
  sound: z.string().max(400).nullable(),
  pros: z.array(z.string().max(300)).max(8),
  cons: z.array(z.string().max(300)).max(8),
  /** Warranty, emissions, legality, fitment. */
  watchOutFor: z.array(z.string().max(300)).max(8),
  confidence: z.enum(['low', 'medium', 'high']),
});
export type AdvisorAnswer = z.infer<typeof advisorAnswerSchema>;

// ---------------------------------------------------------------------------
// Invoice photo reading
// ---------------------------------------------------------------------------

/** ~3 MB of base64 (~2.2 MB image). The browser shrinks photos well below this. */
export const MAX_IMAGE_BASE64_CHARS = 3_000_000;

export const invoiceReadRequestSchema = z.object({
  imageBase64: z.string().min(100).max(MAX_IMAGE_BASE64_CHARS, 'Photo is too large'),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
});
export type InvoiceReadRequest = z.infer<typeof invoiceReadRequestSchema>;

/** What the AI returns. Lenient on purpose: anything odd becomes null or "other". */
export const invoiceExtractionSchema = z.object({
  date: z.string().nullable().catch(null),
  mileage: z.number().nullable().catch(null),
  provider: z.enum(['dealer', 'shop', 'diy']).nullable().catch(null),
  services: z
    .array(
      z.object({
        description: z.string().catch(''),
        type: serviceTypeId.catch('other'),
        costUsd: z.number().nullable().catch(null),
      }),
    )
    .catch([]),
  recommendations: z
    .array(
      z.object({
        description: z.string().catch(''),
        serviceType: serviceTypeId.nullable().catch(null),
      }),
    )
    .catch([]),
});
export type InvoiceExtraction = z.infer<typeof invoiceExtractionSchema>;

/** What the browser receives: a partial draft for the form, plus notes about gaps. */
export const invoiceReadResponseSchema = z.object({
  draft: visitDraftSchema.partial(),
  notes: z.array(z.string()),
});
export type InvoiceReadResponse = z.infer<typeof invoiceReadResponseSchema>;

/** Error body every endpoint returns on failure. */
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.enum([
      'bad-request',
      'forbidden',
      'rate-limited',
      'not-configured',
      'ai-unavailable',
      'ai-bad-answer',
      'server-error',
    ]),
    message: z.string(),
  }),
});
export type ApiErrorCode = z.infer<typeof apiErrorSchema>['error']['code'];
