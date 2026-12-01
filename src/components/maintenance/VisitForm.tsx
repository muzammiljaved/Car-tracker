import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { todayIso } from '@/domain/dates';
import { SERVICE_TYPES, isoDate, type ServiceTypeId, type VisitDraft } from '@/domain/schemas';
import { checkVisit, visitToRecords } from '@/domain/visit';
import { useMileage, useRecommendations, useServiceLog } from '@/hooks/useVehicleData';
import { parseMoney, parseWholeNumber } from '@/domain/parse';
import { WarningList } from './WarningList';

const SERVICE_OPTIONS = Object.entries(SERVICE_TYPES) as [ServiceTypeId, string][];
const PROVIDERS = [
  { value: 'dealer', label: 'Dealer' },
  { value: 'shop', label: 'Independent shop' },
  { value: 'diy', label: 'Did it myself' },
] as const;

interface LineState {
  key: string;
  type: ServiceTypeId;
  cost: string;
  notes: string;
}
interface RecState {
  key: string;
  description: string;
  serviceType: ServiceTypeId | '';
}

const newKey = () => crypto.randomUUID();
const emptyLine = (): LineState => ({ key: newKey(), type: 'oil-change', cost: '', notes: '' });

interface VisitFormProps {
  /** Pre-filled values, e.g. read from an invoice photo. */
  initial?: Partial<VisitDraft>;
  /** Shows a "check every field" banner when the values came from AI. */
  prefilledFromPhoto?: boolean;
  /** Things the AI couldn't read, shown so the owner knows what to fill in. */
  notices?: string[];
  onClose: () => void;
}

/**
 * Log one visit to the dealer/shop (or a DIY job): several services at once,
 * plus anything recommended but not done. Nothing is saved until "Save visit".
 */
export function VisitForm({
  initial,
  prefilledFromPhoto = false,
  notices = [],
  onClose,
}: VisitFormProps) {
  const serviceLog = useServiceLog();
  const { readings } = useMileage();
  const recs = useRecommendations();

  const [date, setDate] = useState(initial?.date ?? todayIso());
  const [mileage, setMileage] = useState(initial?.mileage?.toString() ?? '');
  const [provider, setProvider] = useState<VisitDraft['provider']>(initial?.provider ?? 'dealer');
  const [lines, setLines] = useState<LineState[]>(
    initial?.services?.length
      ? initial.services.map((s) => ({
          key: newKey(),
          type: s.type,
          cost: s.costUsd?.toString() ?? '',
          notes: s.notes ?? '',
        }))
      : [emptyLine()],
  );
  const [recRows, setRecRows] = useState<RecState[]>(
    (initial?.recommendations ?? []).map((r) => ({
      key: newKey(),
      description: r.description,
      serviceType: r.serviceType ?? '',
    })),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const mileageNumber = parseWholeNumber(mileage);
  const dateValid = isoDate.safeParse(date).success;

  // Live warnings while typing (e.g. "lower than your Aug 8 record").
  const warnings = useMemo(() => {
    if (!dateValid || mileageNumber === null) return [];
    return checkVisit(
      {
        date,
        mileage: mileageNumber,
        services: lines.map((l) => ({ type: l.type, costUsd: null })),
      },
      { services: serviceLog.records, readings },
      todayIso(),
    );
  }, [date, dateValid, mileageNumber, lines, serviceLog.records, readings]);

  const updateLine = (key: string, patch: Partial<LineState>) =>
    setLines((all) => all.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const updateRec = (key: string, patch: Partial<RecState>) =>
    setRecRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  function buildDraft(): VisitDraft | null {
    const next: Record<string, string> = {};
    if (!dateValid) next.date = 'Pick a date';
    if (mileageNumber === null) next.mileage = 'Enter the odometer reading, e.g. 27113';
    if (lines.length === 0) next.lines = 'Add at least one service';

    const services = lines.map((line) => {
      const cost = parseMoney(line.cost);
      if (Number.isNaN(cost)) next[`cost-${line.key}`] = 'Use a number like 49.99';
      return { type: line.type, costUsd: Number.isNaN(cost) ? null : cost, notes: line.notes };
    });

    setErrors(next);
    if (Object.keys(next).length > 0) return null;
    return {
      date,
      mileage: mileageNumber!,
      provider,
      services,
      recommendations: recRows
        .filter((r) => r.description.trim() !== '') // ignore blank rows
        .map((r) => ({
          description: r.description,
          ...(r.serviceType && { serviceType: r.serviceType }),
        })),
    };
  }

  async function handleSave() {
    const draft = buildDraft();
    if (!draft) return;
    setSaving(true);
    try {
      const records = visitToRecords(draft);
      for (const record of records.services) await serviceLog.add(record);
      for (const rec of records.recommendations) await recs.add(rec);
      onClose();
    } catch (error) {
      setErrors({ form: `Couldn't save: ${(error as Error).message}` });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      title="Log a service visit"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save visit'}
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        {prefilledFromPhoto && (
          <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-sm text-sky-200">
            <p>
              Filled in from your invoice photo by AI. <strong>Check every field</strong> against
              the invoice before saving. The photo itself is not saved.
            </p>
            {notices.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {notices.map((notice) => (
                  <li key={notice}>{notice}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <fieldset className="grid gap-4 sm:grid-cols-3">
          <legend className="sr-only">Visit details</legend>
          <TextField
            label="Date"
            type="date"
            value={date}
            max="2100-12-31"
            onChange={(e) => setDate(e.target.value)}
            error={errors.date}
          />
          <TextField
            label="Mileage"
            inputMode="numeric"
            placeholder="27,113"
            value={mileage}
            onChange={(e) => setMileage(e.target.value)}
            error={errors.mileage}
          />
          <SelectField
            label="Done by"
            value={provider}
            onChange={(e) => setProvider(e.target.value as VisitDraft['provider'])}
          >
            {PROVIDERS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </SelectField>
        </fieldset>

        <WarningList warnings={warnings} />

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-white">Services performed</legend>
          <div className="space-y-3">
            {lines.map((line, index) => (
              <div
                key={line.key}
                className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-[2fr_1fr_auto] sm:items-end"
              >
                <SelectField
                  label={`Service ${index + 1}`}
                  value={line.type}
                  onChange={(e) => updateLine(line.key, { type: e.target.value as ServiceTypeId })}
                >
                  {SERVICE_OPTIONS.map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </SelectField>
                <TextField
                  label="Cost ($)"
                  inputMode="decimal"
                  placeholder="Blank = not recorded"
                  value={line.cost}
                  onChange={(e) => updateLine(line.key, { cost: e.target.value })}
                  error={errors[`cost-${line.key}`]}
                />
                <Button
                  variant="danger"
                  aria-label={`Remove service ${index + 1}`}
                  onClick={() => setLines((all) => all.filter((l) => l.key !== line.key))}
                  disabled={lines.length === 1}
                >
                  Remove
                </Button>
                <TextField
                  className="sm:col-span-3"
                  label="Notes"
                  placeholder="e.g. 0W-20 full synthetic, 5 qt"
                  value={line.notes}
                  onChange={(e) => updateLine(line.key, { notes: e.target.value })}
                />
              </div>
            ))}
          </div>
          {errors.lines && <p className="mt-2 text-sm text-red-400">{errors.lines}</p>}
          <Button
            size="sm"
            className="mt-3"
            onClick={() => setLines((all) => [...all, emptyLine()])}
          >
            + Add service
          </Button>
        </fieldset>

        <fieldset>
          <legend className="mb-1 text-sm font-semibold text-white">
            Recommended, not performed
          </legend>
          <p className="mb-3 text-xs text-slate-500">
            Things the shop suggested but didn't do. They'll show up as open recommendations.
          </p>
          <div className="space-y-3">
            {recRows.map((rec, index) => (
              <div
                key={rec.key}
                className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-[2fr_1.5fr_auto] sm:items-end"
              >
                <TextField
                  label={`Recommendation ${index + 1}`}
                  placeholder="e.g. Replace engine air filter"
                  value={rec.description}
                  onChange={(e) => updateRec(rec.key, { description: e.target.value })}
                />
                <SelectField
                  label="Type (optional)"
                  value={rec.serviceType}
                  onChange={(e) =>
                    updateRec(rec.key, { serviceType: e.target.value as ServiceTypeId | '' })
                  }
                >
                  <option value="">-</option>
                  {SERVICE_OPTIONS.map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </SelectField>
                <Button
                  variant="danger"
                  aria-label={`Remove recommendation ${index + 1}`}
                  onClick={() => setRecRows((all) => all.filter((r) => r.key !== rec.key))}
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
          <Button
            size="sm"
            className="mt-3"
            onClick={() =>
              setRecRows((all) => [...all, { key: newKey(), description: '', serviceType: '' }])
            }
          >
            + Add recommendation
          </Button>
        </fieldset>

        {errors.form && <p className="text-sm text-red-400">{errors.form}</p>}
      </div>
    </Modal>
  );
}
