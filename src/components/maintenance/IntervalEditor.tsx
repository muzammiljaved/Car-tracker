import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import type { ScheduleItem, ScheduleOverride } from '@/domain/schemas';
import { parseWholeNumber } from '@/domain/parse';

interface IntervalEditorProps {
  /** The item as it is now (factory + any of the owner's changes). */
  current: ScheduleItem;
  /** The untouched factory item, shown as hints. */
  factory: ScheduleItem;
  onSave: (override: ScheduleOverride) => Promise<void>;
  onReset: () => Promise<void>;
  onClose: () => void;
}

type FieldKey = 'intervalMi' | 'intervalMonths' | 'remindAtMi' | 'firstAtMi';

const toText = (n: number | undefined) => (n === undefined ? '' : String(n));

export function IntervalEditor({
  current,
  factory,
  onSave,
  onReset,
  onClose,
}: IntervalEditorProps) {
  const [values, setValues] = useState<Record<FieldKey, string>>({
    intervalMi: toText(current.intervalMi),
    intervalMonths: toText(current.intervalMonths),
    remindAtMi: toText(current.remindAtMi),
    firstAtMi: toText(current.firstAtMi),
  });
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [saving, setSaving] = useState(false);

  const set = (key: FieldKey) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [key]: event.target.value }));

  async function handleSave() {
    const nextErrors: Partial<Record<FieldKey, string>> = {};
    const parsed: Partial<Record<FieldKey, number>> = {};
    for (const key of Object.keys(values) as FieldKey[]) {
      if (values[key].trim() === '') continue; // empty = no limit of this kind
      const n = parseWholeNumber(values[key]);
      if (n === null || n <= 0) nextErrors[key] = 'Enter a whole number above 0';
      else parsed[key] = n;
    }
    if (parsed.intervalMi === undefined && parsed.intervalMonths === undefined) {
      nextErrors.intervalMi = 'Set miles, months or both';
    }
    if (
      parsed.remindAtMi !== undefined &&
      parsed.intervalMi !== undefined &&
      parsed.remindAtMi >= parsed.intervalMi
    ) {
      nextErrors.remindAtMi = 'The reminder must come before the due point';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      // Save every field explicitly (even "no limit"), so the owner's choice
      // isn't silently replaced by a factory value.
      await onSave({
        intervalMi: parsed.intervalMi ?? null,
        intervalMonths: parsed.intervalMonths ?? null,
        remindAtMi: parsed.remindAtMi ?? null,
        ...(factory.firstAtMi !== undefined && { firstAtMi: parsed.firstAtMi ?? null }),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  const factoryHint = (n: number | undefined, unit: string) =>
    n === undefined ? 'Factory: not set' : `Factory: ${n.toLocaleString()} ${unit}`;

  return (
    <Modal
      open
      title={`Edit interval: ${current.name}`}
      onClose={onClose}
      footer={
        <>
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={async () => {
              await onReset();
              onClose();
            }}
          >
            Reset to default
          </Button>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            Save
          </Button>
        </>
      }
    >
      <p className="mb-4 text-sm text-slate-400">
        Due when <em>either</em> limit is reached, whichever comes first. Leave a field empty to
        ignore that limit.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Every (miles)"
          inputMode="numeric"
          value={values.intervalMi}
          onChange={set('intervalMi')}
          hint={factoryHint(factory.intervalMi, 'mi')}
          error={errors.intervalMi}
        />
        <TextField
          label="Every (months)"
          inputMode="numeric"
          value={values.intervalMonths}
          onChange={set('intervalMonths')}
          hint={factoryHint(factory.intervalMonths, 'months')}
          error={errors.intervalMonths}
        />
        <TextField
          label="Remind me at (miles since last)"
          inputMode="numeric"
          value={values.remindAtMi}
          onChange={set('remindAtMi')}
          hint="Empty = remind at 80% of the interval"
          error={errors.remindAtMi}
        />
        {factory.firstAtMi !== undefined && (
          <TextField
            label="First time at (miles)"
            inputMode="numeric"
            value={values.firstAtMi}
            onChange={set('firstAtMi')}
            hint={factoryHint(factory.firstAtMi, 'mi')}
            error={errors.firstAtMi}
          />
        )}
      </div>
    </Modal>
  );
}
