import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { formatDate, formatMiles } from '@/domain/format';
import type { Recommendation } from '@/domain/schemas';

interface RecommendationsListProps {
  recommendations: Recommendation[];
  onSetStatus: (id: string, status: Recommendation['status']) => void;
}

/** Open "recommended, not performed" items from past visits. */
export function RecommendationsList({ recommendations, onSetStatus }: RecommendationsListProps) {
  const open = recommendations
    .filter((r) => r.status === 'open')
    .sort((a, b) => b.date.localeCompare(a.date));
  if (open.length === 0) return null;

  return (
    <section aria-labelledby="recs-heading">
      <h2
        id="recs-heading"
        className="mb-3 text-sm font-semibold tracking-wide text-slate-400 uppercase"
      >
        Recommended by the shop ({open.length})
      </h2>
      <Card>
        <ul className="divide-y divide-line">
          {open.map((rec) => (
            <li
              key={rec.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm text-slate-200">{rec.description}</p>
                <p className="text-xs text-slate-500">
                  {formatDate(rec.date)} · {formatMiles(rec.mileage)}
                </p>
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => onSetStatus(rec.id, 'dismissed')}>
                  Dismiss
                </Button>
                <Button size="sm" onClick={() => onSetStatus(rec.id, 'done')}>
                  Mark done
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
