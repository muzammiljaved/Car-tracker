import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { todayIso } from '@/domain/dates';
import { SERVICE_TYPES, isoDate, type ServiceRecord, type ServiceTypeId } from '@/domain/schemas';
import { checkVisit } from '@/domain/visit';
import { useMileage, useServiceLog } from '@/hooks/useVehicleData';
import { parseMoney, parseWholeNumber } from '@/domain/parse';
import { WarningList } from './WarningList';

interface EditRecordModalProps {
  record: ServiceRecord;
  onClose: () => void;
}

export function EditRecordModal({ record, onClose }: EditRecordModalProps) {
  const serviceLog = useServiceLog();
  const { readings } = useMileage();

  const [date, setDate] = useState(record.date);
  const [mileage, setMileage] = useState(String(record.mileage));
  const [type, setType] = useState<ServiceTypeId>(record.type);
  const [provider, setProvider] = useState(record.provider);
  const [cost, setCost] = useState(record.costUsd?.toString() ?? '');
  const [notes, setNotes] = useState(record.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  const mileageNumber = parseWholeNumber(mileage);
  const others = useMemo(
    () => serviceLog.records.filter((r) => r.id !== record.id),
    [serviceLog.records, record.id],
  );
  const warnings = useMemo(
    () =>
      isoDate.safeParse(date).success && mileageNumber !== null
        ? checkVisit(
            { date, mileage: mileageNumber, services: [{ type, costUsd: null }] },
            { services: others, readings },
            todayIso(),
          )
        : [],
    [date, mileageNumber, type, others, readings],
  );

  async function handleSave() {
    const next: Record<string, string> = {};
    const costValue = parseMoney(cost);
    if (!isoDate.safeParse(date).success) next.date = 'Pick a date';
    if (mileageNumber === null) next.mileage = 'Enter a whole number';
    if (Number.isNaN(costValue)) next.cost = 'Use a number like 49.99';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    await serviceLog.update(record.id, {
      date,
      mileage: mileageNumber!,
      type,
      provider,
      costUsd: costValue,
      notes: notes.trim() || undefined,
    });
    onClose();
  }

  async function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true); // two taps to delete: no accidental loss
      return;
    }
    await serviceLog.remove(record.id);
    onClose();
  }

  return (
    <Modal
      open
      title="Edit service"
      onClose={onClose}
      footer={
        <>
          <Button variant="danger" className="mr-auto" onClick={handleDelete}>
            {confirmDelete ? 'Tap again to delete' : 'Delete'}
          </Button>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={handleSave}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Service"
          className="sm:col-span-2"
          value={type}
          onChange={(e) => setType(e.target.value as ServiceTypeId)}
        >
          {Object.entries(SERVICE_TYPES).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          error={errors.date}
        />
        <TextField
          label="Mileage"
          inputMode="numeric"
          value={mileage}
          onChange={(e) => setMileage(e.target.value)}
          error={errors.mileage}
        />
        <SelectField
          label="Done by"
          value={provider}
          onChange={(e) => setProvider(e.target.value as ServiceRecord['provider'])}
        >
          <option value="dealer">Dealer</option>
          <option value="shop">Independent shop</option>
          <option value="diy">Did it myself</option>
        </SelectField>
        <TextField
          label="Cost ($)"
          inputMode="decimal"
          placeholder="Blank = not recorded"
          value={cost}
          onChange={(e) => setCost(e.target.value)}
          error={errors.cost}
        />
        <TextField
          label="Notes"
          className="sm:col-span-2"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <div className="sm:col-span-2">
          <WarningList warnings={warnings} />
        </div>
      </div>
    </Modal>
  );
}
