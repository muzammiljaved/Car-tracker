import { Link } from 'react-router-dom';
import { StatusBadge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { headline } from '@/components/maintenance/statusText';
import { formatDate } from '@/domain/format';
import type { ItemStatus } from '@/domain/maintenance';
import { estimateDateAtMileage, type OdometerValue } from '@/domain/mileage';

interface DueSummaryProps {
  statuses: ItemStatus[];
  current: OdometerValue | null;
  milesPerDay: number | null;
}

/** "About when": by mileage at the current driving pace, or the calendar due date. */
function whenText(status: ItemStatus, current: OdometerValue | null, milesPerDay: number | null) {
  if (status.state === 'overdue') return null;
  const byMiles =
    status.dueAtMi !== null && current
      ? estimateDateAtMileage(status.dueAtMi, current, milesPerDay)
      : null;
  const candidates = [byMiles, status.dueDate].filter((d): d is string => d !== null).sort();
  return candidates[0] ? `≈ ${formatDate(candidates[0])}` : null;
}

function Row({ status, when }: { status: ItemStatus; when: string | null }) {
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-slate-100">{status.item.name}</p>
        <p className="text-xs text-slate-400">
          {headline(status)}
          {when && <span className="text-slate-500"> · {when}</span>}
        </p>
      </div>
      <StatusBadge state={status.state} />
    </li>
  );
}

export function DueSummary({ statuses, current, milesPerDay }: DueSummaryProps) {
  const urgent = statuses.filter((s) => s.state === 'overdue' || s.state === 'due-soon');
  const nextUp = statuses.filter((s) => s.state === 'ok').slice(0, 3);

  return (
    <Card>
      <header className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="text-sm font-semibold tracking-wide text-slate-400 uppercase">
          Maintenance
        </h2>
        <Link to="/maintenance" className="text-sm text-accent hover:underline">
          See all →
        </Link>
      </header>

      {urgent.length === 0 ? (
        <p className="px-4 py-3 text-sm text-emerald-300">Nothing overdue or due soon. 🎉</p>
      ) : (
        <ul className="divide-y divide-line" aria-label="Overdue and due soon">
          {urgent.map((s) => (
            <Row key={s.item.id} status={s} when={whenText(s, current, milesPerDay)} />
          ))}
        </ul>
      )}

      {nextUp.length > 0 && (
        <>
          <h3 className="border-t border-line px-4 pt-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Next up
          </h3>
          <ul className="divide-y divide-line" aria-label="Next up">
            {nextUp.map((s) => (
              <Row key={s.item.id} status={s} when={whenText(s, current, milesPerDay)} />
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
