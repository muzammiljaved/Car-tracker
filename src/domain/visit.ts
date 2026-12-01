/**
 * Turning a reviewed visit draft into saved records, and the safety checks
 * shown before saving. The checks are warnings, not errors: the owner can
 * still save (they may be backfilling old invoices).
 */
import { formatDate, formatMiles } from './format';
import type { MileageReading, Recommendation, ServiceRecord, VisitDraft } from './schemas';
import { SERVICE_TYPES } from './schemas';

export type VisitWarningCode =
  | 'mileage-lower-than-earlier'
  | 'mileage-same-as-earlier'
  | 'mileage-higher-than-later'
  | 'future-date'
  | 'possible-duplicate';

export interface VisitWarning {
  code: VisitWarningCode;
  message: string;
}

interface Odometer {
  date: string;
  mileage: number;
}

export function checkVisit(
  draft: Pick<VisitDraft, 'date' | 'mileage' | 'services'>,
  existing: { services: ServiceRecord[]; readings: MileageReading[] },
  today: string,
): VisitWarning[] {
  const warnings: VisitWarning[] = [];
  const points: Odometer[] = [...existing.services, ...existing.readings];

  // Highest mileage recorded on an earlier date.
  const earlier = points
    .filter((p) => p.date < draft.date)
    .reduce<Odometer | null>((best, p) => (!best || p.mileage > best.mileage ? p : best), null);

  if (earlier && draft.mileage < earlier.mileage) {
    warnings.push({
      code: 'mileage-lower-than-earlier',
      message: `${formatMiles(draft.mileage)} is lower than your ${formatDate(earlier.date)} record (${formatMiles(earlier.mileage)}). Invoices sometimes print the wrong mileage. Check it against your odometer.`,
    });
  } else if (earlier && draft.mileage === earlier.mileage) {
    warnings.push({
      code: 'mileage-same-as-earlier',
      message: `${formatMiles(draft.mileage)} is exactly the same as your ${formatDate(earlier.date)} record. The invoice may have reused an old reading.`,
    });
  }

  // Lowest mileage recorded on a later date (backfilling an old invoice).
  const later = points
    .filter((p) => p.date > draft.date)
    .reduce<Odometer | null>((best, p) => (!best || p.mileage < best.mileage ? p : best), null);
  if (later && draft.mileage > later.mileage) {
    warnings.push({
      code: 'mileage-higher-than-later',
      message: `${formatMiles(draft.mileage)} is higher than your later ${formatDate(later.date)} record (${formatMiles(later.mileage)}).`,
    });
  }

  if (draft.date > today) {
    warnings.push({ code: 'future-date', message: `${formatDate(draft.date)} is in the future.` });
  }

  const sameDay = new Set(
    existing.services.filter((s) => s.date === draft.date).map((s) => s.type),
  );
  const duplicates = [...new Set(draft.services.map((s) => s.type))].filter((t) => sameDay.has(t));
  if (duplicates.length > 0) {
    const names = duplicates.map((t) => SERVICE_TYPES[t]).join(', ');
    warnings.push({
      code: 'possible-duplicate',
      message: `Already logged on ${formatDate(draft.date)}: ${names}. This may be a duplicate.`,
    });
  }

  return warnings;
}

/** Split a reviewed draft into the records to save. */
export function visitToRecords(draft: VisitDraft): {
  services: Omit<ServiceRecord, 'id'>[];
  recommendations: Omit<Recommendation, 'id'>[];
} {
  return {
    services: draft.services.map((line) => ({
      date: draft.date,
      mileage: draft.mileage,
      provider: draft.provider,
      type: line.type,
      costUsd: line.costUsd,
      ...(line.notes?.trim() && { notes: line.notes.trim() }),
    })),
    recommendations: draft.recommendations.map((rec) => ({
      date: draft.date,
      mileage: draft.mileage,
      description: rec.description.trim(),
      ...(rec.serviceType && { serviceType: rec.serviceType }),
      status: 'open' as const,
    })),
  };
}

// ---------------------------------------------------------------------------
// Grouping the service log back into visits (one invoice each)
// ---------------------------------------------------------------------------

export interface Visit {
  key: string;
  date: string;
  mileage: number;
  provider: ServiceRecord['provider'];
  records: ServiceRecord[];
}

/** Records from the same day, mileage and provider form one visit (one invoice). */
export function groupIntoVisits(records: ServiceRecord[]): Visit[] {
  const visits = new Map<string, Visit>();
  for (const record of records) {
    const key = `${record.date}|${record.mileage}|${record.provider}`;
    const visit = visits.get(key) ?? {
      key,
      date: record.date,
      mileage: record.mileage,
      provider: record.provider,
      records: [],
    };
    visit.records.push(record);
    visits.set(key, visit);
  }
  return [...visits.values()].sort((a, b) => b.date.localeCompare(a.date) || b.mileage - a.mileage);
}

/** Sum of known costs; "Not recorded" only if nothing in the visit has a cost. */
export function visitTotal(records: ServiceRecord[]): number | null {
  const known = records.filter((r) => r.costUsd !== null);
  return known.length === 0 ? null : known.reduce((sum, r) => sum + r.costUsd!, 0);
}
