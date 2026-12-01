import type { ReactNode } from 'react';
import type { DueState } from '@/domain/maintenance';

type Tone = 'red' | 'amber' | 'green' | 'slate' | 'blue';

const TONES: Record<Tone, string> = {
  red: 'bg-red-500/15 text-red-300 ring-red-500/30',
  amber: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
  green: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
  slate: 'bg-slate-500/15 text-slate-300 ring-slate-500/30',
  blue: 'bg-sky-500/15 text-sky-300 ring-sky-500/30',
};

export function Badge({ tone = 'slate', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

const STATE_BADGE: Record<DueState, { tone: Tone; label: string }> = {
  overdue: { tone: 'red', label: 'Overdue' },
  'due-soon': { tone: 'amber', label: 'Due soon' },
  ok: { tone: 'green', label: 'OK' },
  unscheduled: { tone: 'slate', label: 'No schedule' },
};

/** Status pill. Text label as well as colour, so it doesn't rely on colour alone. */
export function StatusBadge({ state }: { state: DueState }) {
  const { tone, label } = STATE_BADGE[state];
  return <Badge tone={tone}>{label}</Badge>;
}
