import { LazyCarViewer } from '@/components/car3d/LazyCarViewer';
import { DueSummary } from '@/components/home/DueSummary';
import { MileageCard } from '@/components/home/MileageCard';
import { Card } from '@/components/ui/Card';
import { formatDate, formatMiles } from '@/domain/format';
import { todayIso } from '@/domain/dates';
import { SERVICE_TYPES } from '@/domain/schemas';
import { useMaintenanceStatuses, useMileage, useVehicle } from '@/hooks/useVehicleData';

export default function HomePage() {
  const { vehicle, model } = useVehicle();
  const { specs } = model;
  const { statuses, loading } = useMaintenanceStatuses();
  const { current, milesPerDay } = useMileage();

  const free = vehicle.freeMaintenance;
  const freeMilesLeft = free && current ? free.untilMi - current.mileage : null;
  const freeActive =
    free && freeMilesLeft !== null && freeMilesLeft > 0 && todayIso() < free.untilDate;
  const warnings = vehicle.notes.filter((n) => n.kind === 'warning');

  const specChips = [
    `${specs.engine.horsepower} hp`,
    `${specs.engine.torqueLbFt} lb-ft`,
    `${specs.engine.displacementL}L ${specs.engine.aspiration === 'turbocharged' ? 'turbo' : ''}`.trim(),
    specs.transmission.replace(/\s*\(.*\)/, ''),
    specs.drivetrain,
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <section aria-labelledby="car-heading" className="space-y-3">
        <div>
          <h1 id="car-heading" className="text-2xl font-semibold text-white">
            {specs.year} {specs.make} {specs.model} {specs.trim}
          </h1>
          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Specs">
            {specChips.map((chip) => (
              <li
                key={chip}
                className="rounded-full border border-line px-2.5 py-0.5 text-xs text-slate-300"
              >
                {chip}
              </li>
            ))}
          </ul>
        </div>
        <Card className="relative h-72 overflow-hidden bg-gradient-to-b from-panel to-surface sm:h-96 lg:h-[460px]">
          <LazyCarViewer
            color={vehicle.color.hex}
            glbUrl={vehicle.model3d.glbUrl}
            glbRotationYDeg={vehicle.model3d.rotationYDeg}
          />
          <p className="pointer-events-none absolute bottom-3 left-4 text-xs text-slate-500">
            {vehicle.color.name} · drag to spin · pinch to zoom
          </p>
        </Card>
      </section>

      <aside className="space-y-4">
        <MileageCard />

        {warnings.map((note) => (
          <p
            key={note.text}
            className="flex gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
          >
            <span aria-hidden="true">⚠️</span>
            {note.text}
          </p>
        ))}

        {freeActive && (
          <Card className="p-4 text-sm">
            <p className="font-medium text-sky-300">Free maintenance</p>
            <p className="mt-1 text-slate-400">
              {free!.covers.map((type) => SERVICE_TYPES[type]).join(', ')}: free for{' '}
              {formatMiles(freeMilesLeft!)} more or until {formatDate(free!.untilDate)}, whichever
              comes first.
            </p>
          </Card>
        )}

        {!loading && <DueSummary statuses={statuses} current={current} milesPerDay={milesPerDay} />}
      </aside>
    </div>
  );
}
