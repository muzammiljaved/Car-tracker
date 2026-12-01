import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { AdvisorAnswer } from '@/domain/aiContract';
import { formatGain, formatUsdRange } from '@/domain/format';

interface AdvisorAnswerCardProps {
  answer: AdvisorAnswer;
  stockHp: number;
  stockTorque: number;
  onAddToWishlist: () => void;
}

const CONFIDENCE_TONE = { low: 'amber', medium: 'blue', high: 'green' } as const;

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-lg bg-surface p-3">
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="mt-0.5 font-semibold text-white">{value}</dd>
      {detail && <dd className="text-xs text-slate-500">{detail}</dd>}
    </div>
  );
}

function BulletList({ title, items, tone }: { title: string; items: string[]; tone: string }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h4 className={`text-xs font-semibold tracking-wide uppercase ${tone}`}>{title}</h4>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-300 marker:text-slate-600">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

/** One advisor answer, clearly labelled as an estimate. */
export function AdvisorAnswerCard({
  answer,
  stockHp,
  stockTorque,
  onAddToWishlist,
}: AdvisorAnswerCardProps) {
  const isCarQuestion = answer.partName !== 'N/A';
  const { horsepowerGain: hp, torqueGainLbFt: tq } = answer;
  const newValue = (stock: number, r: { min: number; max: number }) =>
    `${stock} → ${Math.round(stock + r.min)}${r.min === r.max ? '' : `–${Math.round(stock + r.max)}`}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold text-white">{isCarQuestion ? answer.partName : 'Answer'}</h3>
        <Badge tone="amber">AI estimate</Badge>
        <Badge tone={CONFIDENCE_TONE[answer.confidence]}>{answer.confidence} confidence</Badge>
      </div>

      {isCarQuestion && (
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat
            label="Horsepower"
            value={hp ? formatGain(hp, 'hp') : 'No change'}
            detail={
              hp && (hp.min !== 0 || hp.max !== 0) ? `${newValue(stockHp, hp)} hp` : undefined
            }
          />
          <Stat
            label="Torque"
            value={tq ? formatGain(tq, 'lb-ft') : 'No change'}
            detail={
              tq && (tq.min !== 0 || tq.max !== 0)
                ? `${newValue(stockTorque, tq)} lb-ft`
                : undefined
            }
          />
          <Stat
            label="Cost (parts + install)"
            value={answer.costUsd ? formatUsdRange(answer.costUsd) : '-'}
          />
          <Stat label="Sound" value={answer.sound ? 'Changes' : 'No change'} />
        </dl>
      )}

      <p className="text-sm leading-relaxed text-slate-300">{answer.summary}</p>
      {answer.sound && (
        <p className="text-sm text-slate-300">
          <span className="font-medium text-slate-200">Sound: </span>
          {answer.sound}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <BulletList title="Pros" items={answer.pros} tone="text-emerald-400" />
        <BulletList title="Cons" items={answer.cons} tone="text-red-400" />
      </div>
      <BulletList title="Watch out for" items={answer.watchOutFor} tone="text-amber-400" />

      {isCarQuestion && (
        <Button size="sm" onClick={onAddToWishlist}>
          + Add “{answer.partName}” to wishlist
        </Button>
      )}
    </div>
  );
}
