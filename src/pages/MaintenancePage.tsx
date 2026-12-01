import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DueList } from '@/components/maintenance/DueList';
import { EditRecordModal } from '@/components/maintenance/EditRecordModal';
import { IntervalEditor } from '@/components/maintenance/IntervalEditor';
import { PhotoImport } from '@/components/maintenance/PhotoImport';
import { RecommendationsList } from '@/components/maintenance/RecommendationsList';
import { ServiceHistory } from '@/components/maintenance/ServiceHistory';
import { VisitForm } from '@/components/maintenance/VisitForm';
import { todayIso } from '@/domain/dates';
import { formatMiles } from '@/domain/format';
import type { InvoiceReadResponse } from '@/domain/aiContract';
import type { ItemStatus } from '@/domain/maintenance';
import type { ServiceRecord } from '@/domain/schemas';
import {
  useMaintenanceStatuses,
  useRecommendations,
  useScheduleOverrides,
  useServiceLog,
  useVehicle,
} from '@/hooks/useVehicleData';

/** Which dialog is open. Only one at a time. */
type Dialog =
  | { kind: 'none' }
  | { kind: 'log-visit'; fromPhoto?: InvoiceReadResponse }
  | { kind: 'photo' }
  | { kind: 'edit-record'; record: ServiceRecord }
  | { kind: 'edit-interval'; itemId: string };

export default function MaintenancePage() {
  const { vehicle, model } = useVehicle();
  const { statuses, schedule, currentMileage, loading } = useMaintenanceStatuses();
  const serviceLog = useServiceLog();
  const { recommendations, update: updateRecommendation } = useRecommendations();
  const { overrides, setOverride } = useScheduleOverrides();
  const [dialog, setDialog] = useState<Dialog>({ kind: 'none' });
  const close = () => setDialog({ kind: 'none' });

  const free = vehicle.freeMaintenance;
  const isFree = (status: ItemStatus) =>
    !!free &&
    currentMileage < free.untilMi &&
    todayIso() < free.untilDate &&
    status.item.completedBy.some((type) => free.covers.includes(type));

  const dealerQuestions = vehicle.notes.filter((n) => n.kind === 'ask-dealer');

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Maintenance</h1>
          <p className="mt-1 text-slate-400">
            {loading
              ? 'Loading…'
              : `At ${formatMiles(currentMileage)} · ${model.schedule.name.toLowerCase()}`}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button onClick={() => setDialog({ kind: 'photo' })}>📷 Add from photo</Button>
          <Button variant="primary" onClick={() => setDialog({ kind: 'log-visit' })}>
            + Log a visit
          </Button>
        </div>
      </header>

      {!loading && (
        <DueList
          statuses={statuses}
          overrides={overrides}
          isFree={isFree}
          onEditInterval={(itemId) => setDialog({ kind: 'edit-interval', itemId })}
        />
      )}

      <RecommendationsList
        recommendations={recommendations}
        onSetStatus={(id, status) => updateRecommendation(id, { status })}
      />

      {dealerQuestions.length > 0 && (
        <section aria-labelledby="dealer-heading">
          <h2
            id="dealer-heading"
            className="mb-3 text-sm font-semibold tracking-wide text-slate-400 uppercase"
          >
            Ask the dealer next visit
          </h2>
          <Card className="p-4">
            <ul className="list-disc space-y-2 pl-5 text-sm text-slate-300 marker:text-slate-600">
              {dealerQuestions.map((note) => (
                <li key={note.text}>{note.text}</li>
              ))}
            </ul>
          </Card>
        </section>
      )}

      <section aria-labelledby="history-heading">
        <h2
          id="history-heading"
          className="mb-3 text-sm font-semibold tracking-wide text-slate-400 uppercase"
        >
          Service history
        </h2>
        <ServiceHistory
          records={serviceLog.records}
          onEdit={(record) => setDialog({ kind: 'edit-record', record })}
        />
      </section>

      {dialog.kind === 'log-visit' && (
        <VisitForm
          initial={dialog.fromPhoto?.draft}
          prefilledFromPhoto={!!dialog.fromPhoto}
          notices={dialog.fromPhoto?.notes}
          onClose={close}
        />
      )}
      {dialog.kind === 'photo' && (
        <PhotoImport
          onClose={close}
          onFillByHand={() => setDialog({ kind: 'log-visit' })}
          onRead={(result) => setDialog({ kind: 'log-visit', fromPhoto: result })}
        />
      )}
      {dialog.kind === 'edit-record' && <EditRecordModal record={dialog.record} onClose={close} />}
      {dialog.kind === 'edit-interval' && (
        <IntervalEditor
          current={schedule.find((i) => i.id === dialog.itemId)!}
          factory={model.schedule.items.find((i) => i.id === dialog.itemId)!}
          onSave={(override) => setOverride(dialog.itemId, override)}
          onReset={() => setOverride(dialog.itemId, null)}
          onClose={close}
        />
      )}
    </div>
  );
}
