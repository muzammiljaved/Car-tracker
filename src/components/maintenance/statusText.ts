/** Plain-English lines for a maintenance status card. Pure, so it's easy to test. */
import type { ItemStatus } from '@/domain/maintenance';
import { formatDate, formatMiles } from '@/domain/format';

const plural = (n: number, word: string) =>
  `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;

/** The main line: how urgent, in miles or days, whichever decided the status. */
export function headline(s: ItemStatus): string {
  if (s.state === 'unscheduled') return s.item.notes ?? 'No regular service needed.';

  const byTime = s.trigger === 'time' && s.daysLeft !== null;
  if (s.state === 'overdue') {
    return byTime
      ? `Overdue by ${plural(-s.daysLeft!, 'day')}`
      : `Overdue by ${formatMiles(-s.milesLeft!)}`;
  }
  if (s.state === 'due-soon') {
    return byTime ? `${plural(s.daysLeft!, 'day')} left` : `${formatMiles(s.milesLeft!)} left`;
  }
  return s.milesLeft !== null
    ? `${formatMiles(s.milesLeft)} left`
    : `${plural(s.daysLeft!, 'day')} left`;
}

/** "Due at 34,250 mi or Nov 4, 2027" */
export function dueLine(s: ItemStatus): string | null {
  // When overdue, only name the limit(s) already passed: "Was due at 24,000 mi",
  // not "Was due at 24,000 mi or Jan 1, 2028" (that date is still in the future).
  const overdue = s.state === 'overdue';
  const milesPassed = s.milesLeft !== null && s.milesLeft <= 0;
  const datePassed = s.daysLeft !== null && s.daysLeft <= 0;
  const parts = [
    s.dueAtMi !== null && (!overdue || milesPassed) && formatMiles(s.dueAtMi),
    s.dueDate !== null && (!overdue || datePassed) && formatDate(s.dueDate),
  ].filter(Boolean);
  if (parts.length === 0) return null;
  const verb = s.state === 'overdue' ? 'Was due at' : 'Due at';
  return `${verb} ${parts.join(' or ')}`;
}

/** "Last done Nov 4, 2026 at 26,750 mi" or "Never recorded" */
export function lastDoneLine(s: ItemStatus): string | null {
  if (s.state === 'unscheduled') return null;
  if (!s.lastDone) return 'Never recorded';
  return `Last done ${formatDate(s.lastDone.date)} at ${formatMiles(s.lastDone.mileage)}`;
}
