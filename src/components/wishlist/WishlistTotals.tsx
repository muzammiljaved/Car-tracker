import { Card } from '@/components/ui/Card';
import { formatUsd } from '@/domain/format';
import type { Totals } from '@/domain/wishlist';

/** Total / bought / left, plus a progress bar of how much has been bought. */
export function WishlistTotals({ totals }: { totals: Totals }) {
  const percent = totals.total === 0 ? 0 : Math.round((totals.bought / totals.total) * 100);
  const tiles = [
    { label: 'Total', value: totals.total, tone: 'text-white' },
    { label: 'Bought', value: totals.bought, tone: 'text-emerald-300' },
    { label: 'Left to buy', value: totals.left, tone: 'text-amber-300' },
  ];

  return (
    <Card className="p-4">
      <dl className="grid grid-cols-3 gap-2 text-center sm:text-left">
        {tiles.map((tile) => (
          <div key={tile.label}>
            <dt className="text-xs text-slate-400">{tile.label}</dt>
            <dd className={`mt-0.5 text-lg font-semibold tabular-nums sm:text-2xl ${tile.tone}`}>
              {formatUsd(tile.value)}
            </dd>
          </div>
        ))}
      </dl>
      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-surface"
        role="progressbar"
        aria-label="Share of wishlist bought, by cost"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-emerald-500 transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {totals.boughtCount} of {totals.count} items bought · {percent}% of the cost
      </p>
    </Card>
  );
}
