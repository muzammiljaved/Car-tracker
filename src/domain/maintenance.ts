/**
 * Works out what maintenance is due, due soon or overdue.
 *
 * These are pure functions: same input -> same output, no React, no storage,
 * no clock (today's date is passed in). That makes them easy to unit test.
 */
import { addDays, addMonths, daysBetween, monthStart } from './dates';
import type { AssumedCoverage, ScheduleItem, ScheduleOverride, ServiceRecord } from './schemas';

/** Share of an interval after which an item counts as "due soon" (when no custom reminder). */
export const DEFAULT_REMIND_FRACTION = 0.8;

export type DueState = 'overdue' | 'due-soon' | 'ok' | 'unscheduled';

export interface MaintenanceContext {
  currentMileage: number;
  /** "YYYY-MM-DD" */
  today: string;
  /** When the car was delivered ("YYYY-MM"). Used as the start for never-done items. */
  deliveredMonth: string;
}

export interface ItemStatus {
  item: ScheduleItem;
  state: DueState;
  /**
   * Most recent matching service, or null if never logged.
   * `assumed` is true when it only counts because of the owner's assumption
   * (e.g. "assumed covered by dealer inspection").
   */
  lastDone: { date: string; mileage: number; assumed: boolean } | null;
  dueAtMi: number | null;
  /** Negative = overdue by that many miles. */
  milesLeft: number | null;
  dueDate: string | null;
  /** Negative = overdue by that many days. */
  daysLeft: number | null;
  /** Which limit decided the state: miles or time. */
  trigger: 'mileage' | 'time' | null;
}

/**
 * Build the owner's effective schedule: their custom intervals merged over the
 * factory ones, plus any "assumed covered by" rules.
 */
export function applyOverrides(
  items: ScheduleItem[],
  overrides: Record<string, ScheduleOverride>,
  assumedCoverage: Record<string, AssumedCoverage> = {},
): ScheduleItem[] {
  return items.map((item) => {
    const merged: ScheduleItem = { ...item };
    for (const [key, value] of Object.entries(overrides[item.id] ?? {})) {
      const field = key as keyof ScheduleOverride;
      if (value === null)
        delete merged[field]; // owner removed this limit
      else if (value !== undefined) merged[field] = value;
    }
    const assumed = assumedCoverage[item.id];
    return {
      ...merged,
      ...(assumed && {
        assumedCompletedBy: assumed.serviceTypes,
        assumptionNote: assumed.note,
      }),
    };
  });
}

/** Is `a` a later service than `b`? (date first, mileage breaks ties) */
const isLater = (a: ServiceRecord, b: ServiceRecord) =>
  a.date > b.date || (a.date === b.date && a.mileage > b.mileage);

/**
 * The most recent service that counts as doing this item. A confirmed record
 * (e.g. an actual hose inspection) beats an assumed one from the same visit.
 */
export function findLastDone(
  item: ScheduleItem,
  records: ServiceRecord[],
): { record: ServiceRecord; assumed: boolean } | null {
  let latest: { record: ServiceRecord; assumed: boolean } | null = null;
  for (const record of records) {
    const confirmed = item.completedBy.includes(record.type);
    const assumed = !confirmed && (item.assumedCompletedBy ?? []).includes(record.type);
    if (!confirmed && !assumed) continue;

    const sameVisitButConfirmed =
      latest !== null &&
      latest.assumed &&
      confirmed &&
      record.date === latest.record.date &&
      record.mileage === latest.record.mileage;

    if (!latest || isLater(record, latest.record) || sameVisitButConfirmed) {
      latest = { record, assumed };
    }
  }
  return latest;
}

const SEVERITY: Record<DueState, number> = { overdue: 0, 'due-soon': 1, ok: 2, unscheduled: 3 };

export function getItemStatus(
  item: ScheduleItem,
  records: ServiceRecord[],
  ctx: MaintenanceContext,
): ItemStatus {
  const last = findLastDone(item, records);
  const lastDone = last
    ? { date: last.record.date, mileage: last.record.mileage, assumed: last.assumed }
    : null;

  // Starting point: the last service, or the car's delivery if never done.
  const baseMi = lastDone?.mileage ?? 0;
  const baseDate = lastDone?.date ?? monthStart(ctx.deliveredMonth);

  // Never done + a special first interval (e.g. coolant at 120k) -> use it.
  const useFirst = !lastDone;
  const spanMi = (useFirst ? item.firstAtMi : undefined) ?? item.intervalMi;
  const spanMonths = (useFirst ? item.firstAtMonths : undefined) ?? item.intervalMonths;

  if (spanMi === undefined && spanMonths === undefined) {
    return {
      item,
      state: 'unscheduled',
      lastDone,
      dueAtMi: null,
      milesLeft: null,
      dueDate: null,
      daysLeft: null,
      trigger: null,
    };
  }

  // --- Mileage check ---
  let mileState: DueState = 'ok';
  let dueAtMi: number | null = null;
  let milesLeft: number | null = null;
  if (spanMi !== undefined) {
    dueAtMi = baseMi + spanMi;
    milesLeft = dueAtMi - ctx.currentMileage;
    const remindSpan = item.remindAtMi ?? Math.round(spanMi * DEFAULT_REMIND_FRACTION);
    const remindAtMi = baseMi + Math.min(remindSpan, spanMi);
    if (ctx.currentMileage >= dueAtMi) mileState = 'overdue';
    else if (ctx.currentMileage >= remindAtMi) mileState = 'due-soon';
  }

  // --- Time check ---
  let timeState: DueState = 'ok';
  let dueDate: string | null = null;
  let daysLeft: number | null = null;
  if (spanMonths !== undefined) {
    dueDate = addMonths(baseDate, spanMonths);
    daysLeft = daysBetween(ctx.today, dueDate);
    const spanDays = daysBetween(baseDate, dueDate);
    const remindDate = addDays(baseDate, Math.round(spanDays * DEFAULT_REMIND_FRACTION));
    if (ctx.today >= dueDate) timeState = 'overdue';
    else if (ctx.today >= remindDate) timeState = 'due-soon';
  }

  // Whichever comes first: the more urgent of the two wins.
  const timeWins = spanMonths !== undefined && SEVERITY[timeState] < SEVERITY[mileState];
  return {
    item,
    state: timeWins ? timeState : mileState,
    lastDone,
    dueAtMi,
    milesLeft,
    dueDate,
    daysLeft,
    trigger: spanMi === undefined || timeWins ? 'time' : 'mileage',
  };
}

/** Status of every schedule item, most urgent first. */
export function getMaintenanceStatuses(
  items: ScheduleItem[],
  records: ServiceRecord[],
  ctx: MaintenanceContext,
): ItemStatus[] {
  return items
    .map((item) => getItemStatus(item, records, ctx))
    .sort(
      (a, b) =>
        SEVERITY[a.state] - SEVERITY[b.state] ||
        (a.milesLeft ?? Infinity) - (b.milesLeft ?? Infinity),
    );
}
