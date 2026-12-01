/**
 * Turns the AI's reading of an invoice into a draft for the "Log a visit" form.
 * Cleans every piece of text, drops anything it can't trust, and lists what's
 * missing so the owner knows what to fill in. Never saves anything.
 */
import type { InvoiceExtraction, InvoiceReadResponse } from './aiContract.js';
import { scrubPii } from './pii.js';
import { SERVICE_TYPES, isoDate, type VisitDraft } from './schemas.js';

const MAX_REASONABLE_MILES = 1_000_000;
const clean = (text: string) => scrubPii(text).replace(/\s+/g, ' ').trim();
const toCents = (usd: number) => Math.round(usd * 100) / 100;

export function extractionToDraft(extraction: InvoiceExtraction): InvoiceReadResponse {
  const draft: Partial<VisitDraft> = {};
  const notes: string[] = [];

  if (extraction.date && isoDate.safeParse(extraction.date).success) draft.date = extraction.date;
  else notes.push("Couldn't read the date. Please enter it.");

  const miles = extraction.mileage;
  if (miles !== null && Number.isInteger(miles) && miles >= 0 && miles < MAX_REASONABLE_MILES) {
    draft.mileage = miles;
  } else {
    notes.push("Couldn't read the mileage. Please enter it from the invoice or odometer.");
  }

  if (extraction.provider) draft.provider = extraction.provider;

  draft.services = extraction.services.map((service) => {
    const description = clean(service.description);
    const label = SERVICE_TYPES[service.type];
    const cost = service.costUsd;
    return {
      type: service.type,
      costUsd: cost !== null && Number.isFinite(cost) && cost >= 0 ? toCents(cost) : null,
      // Keep the invoice wording as a note unless it just repeats the type name.
      ...(description &&
        description.toLowerCase() !== label.toLowerCase() && { notes: description }),
    };
  });
  if (draft.services.length === 0) {
    delete draft.services;
    notes.push('No services found. Add them by hand.');
  }

  draft.recommendations = extraction.recommendations
    .map((rec) => ({
      description: clean(rec.description),
      ...(rec.serviceType && { serviceType: rec.serviceType }),
    }))
    .filter((rec) => rec.description !== '');

  return { draft, notes };
}
