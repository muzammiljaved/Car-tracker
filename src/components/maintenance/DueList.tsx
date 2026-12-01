import type { ItemStatus } from '@/domain/maintenance';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { dueLine, headline, lastDoneLine } from './statusText';

const ACCENT: Record<ItemStatus['state'], string> = {
  overdue: 'border-l-overdue',
  'due-soon': 'border-l-soon',
  ok: 'border-l-ok',
  unscheduled: 'border-l-slate-600',
};

interface DueItemCardProps {
  status: ItemStatus;
  isCustomised: boolean;
  isFree: boolean;
  onEditInterval: () => void;
}

function DueItemCard({ status, isCustomised, isFree, onEditInterval }: DueItemCardProps) {
  const { item, state, lastDone } = status;
  const last = lastDoneLine(status);
  const due = dueLine(status);
  const neverDoneFirstDue = !lastDone && item.firstAtMi !== undefined;

  return (
    <Card className={`border-l-4 p-4 ${ACCENT[state]}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-medium text-white">{item.name}</h3>
        <div className="flex flex-wrap gap-1.5">
          {isFree && <Badge tone="blue">Free</Badge>}
          <StatusBadge state={state} />
        </div>
      </div>

      <p
        className={`mt-1 text-sm font-medium ${
          state === 'overdue'
            ? 'text-red-300'
            : state === 'due-soon'
              ? 'text-amber-300'
              : 'text-slate-300'
        }`}
      >
        {headline(status)}
      </p>

      {state !== 'unscheduled' && (
        <dl className="mt-2 space-y-0.5 text-sm text-slate-400">
          {due && <dd>{due}</dd>}
          {last && (
            <dd>
              {last}
              {neverDoneFirstDue && ` (first due at ${item.firstAtMi!.toLocaleString()} mi)`}
            </dd>
          )}
        </dl>
      )}

      {lastDone?.assumed && item.assumptionNote && (
        <p className="mt-2 flex items-start gap-2 text-xs text-sky-300">
          <Badge tone="blue">Assumed</Badge>
          <span className="pt-0.5">{item.assumptionNote}</span>
        </p>
      )}

      {state !== 'unscheduled' && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-500">
            {isCustomised ? 'Your interval' : 'Factory interval'}
          </span>
          <Button size="sm" variant="ghost" onClick={onEditInterval}>
            Edit interval
          </Button>
        </div>
      )}
    </Card>
  );
}

interface DueListProps {
  statuses: ItemStatus[];
  overrides: Record<string, unknown>;
  isFree: (status: ItemStatus) => boolean;
  onEditInterval: (itemId: string) => void;
}

export function DueList({ statuses, overrides, isFree, onEditInterval }: DueListProps) {
  const needsAttention = statuses.filter((s) => s.state === 'overdue' || s.state === 'due-soon');
  const upcoming = statuses.filter((s) => s.state === 'ok');
  const unscheduled = statuses.filter((s) => s.state === 'unscheduled');

  const renderCards = (list: ItemStatus[]) => (
    <div className="grid gap-3 sm:grid-cols-2">
      {list.map((status) => (
        <DueItemCard
          key={status.item.id}
          status={status}
          isCustomised={status.item.id in overrides}
          isFree={isFree(status)}
          onEditInterval={() => onEditInterval(status.item.id)}
        />
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      <section aria-labelledby="attention-heading">
        <h2
          id="attention-heading"
          className="mb-3 text-sm font-semibold tracking-wide text-slate-400 uppercase"
        >
          Needs attention ({needsAttention.length})
        </h2>
        {needsAttention.length > 0 ? (
          renderCards(needsAttention)
        ) : (
          <Card className="p-4 text-sm text-emerald-300">Nothing due right now. 🎉</Card>
        )}
      </section>

      <section aria-labelledby="upcoming-heading">
        <h2
          id="upcoming-heading"
          className="mb-3 text-sm font-semibold tracking-wide text-slate-400 uppercase"
        >
          Coming up ({upcoming.length})
        </h2>
        {renderCards(upcoming)}
      </section>

      {unscheduled.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer list-none text-sm font-semibold tracking-wide text-slate-400 uppercase hover:text-slate-200">
            <span className="mr-1 inline-block transition-transform group-open:rotate-90">›</span>
            No regular service ({unscheduled.length})
          </summary>
          <div className="mt-3">{renderCards(unscheduled)}</div>
        </details>
      )}
    </div>
  );
}
