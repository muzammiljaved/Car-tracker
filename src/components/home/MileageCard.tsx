import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { formatDate, formatMiles } from '@/domain/format';
import { BIG_JUMP_MILES, checkMileageEntry, type MileageEntryWarning } from '@/domain/mileage';
import { parseWholeNumber } from '@/components/maintenance/parse';
import { useMileage } from '@/hooks/useVehicleData';

/** Shows the current odometer reading and lets the owner enter a new one. */
export function MileageCard() {
  const { current, addReading } = useMileage();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<MileageEntryWarning | null>(null);
  const [saved, setSaved] = useState(false);

  const entered = parseWholeNumber(text);

  async function save(force = false) {
    setSaved(false);
    if (entered === null) {
      setError('Enter the odometer number, e.g. 27,500');
      return;
    }
    setError(null);
    const problem = checkMileageEntry(entered, current);
    if (problem && !force) {
      setWarning(problem); // ask before saving something that looks like a typo
      return;
    }
    await addReading(entered);
    setWarning(null);
    setText('');
    setSaved(true);
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void save();
  };

  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold tracking-wide text-slate-400 uppercase">
        Current mileage
      </h2>
      <p className="mt-1 text-3xl font-semibold text-white tabular-nums">
        {current ? formatMiles(current.mileage) : '-'}
      </p>
      {current && <p className="text-xs text-slate-500">as of {formatDate(current.date)}</p>}

      <form onSubmit={onSubmit} className="mt-4 flex gap-2" noValidate>
        <label htmlFor="mileage-input" className="sr-only">
          New odometer reading
        </label>
        <input
          id="mileage-input"
          inputMode="numeric"
          autoComplete="off"
          placeholder="New reading"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setWarning(null);
            setSaved(false);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby="mileage-note"
          className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-base text-slate-100 placeholder:text-slate-500 focus:border-accent focus:ring-1 focus:ring-accent focus:outline-none sm:text-sm"
        />
        <Button type="submit" variant="primary">
          Update
        </Button>
      </form>

      <div id="mileage-note" role="status" className="mt-2 min-h-5 text-sm">
        {error && <p className="text-red-400">{error}</p>}
        {saved && <p className="text-emerald-400">Saved. Reminders updated.</p>}
        {warning && entered !== null && current && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-amber-200">
            <p>
              {warning === 'lower-than-current'
                ? `${formatMiles(entered)} is lower than ${formatMiles(current.mileage)}. Odometers don't go backwards, so check for a typo.`
                : `That's ${formatMiles(entered - current.mileage)} more than last time (over ${BIG_JUMP_MILES.toLocaleString()}). Typo?`}
            </p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" onClick={() => setWarning(null)}>
                Fix it
              </Button>
              <Button size="sm" variant="ghost" onClick={() => void save(true)}>
                Save anyway
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
