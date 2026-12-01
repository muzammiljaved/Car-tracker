import { useMaintenanceStatuses, useVehicle } from '@/hooks/useVehicleData';

export default function HomePage() {
  const { vehicle, model } = useVehicle();
  const { statuses, currentMileage, loading } = useMaintenanceStatuses();
  const count = (state: string) => statuses.filter((s) => s.state === state).length;

  return (
    <section>
      <h1 className="text-2xl font-semibold text-white">{vehicle.nickname}</h1>
      <p className="mt-1 text-slate-400">
        {model.specs.year} {model.specs.make} {model.specs.model} {model.specs.trim} ·{' '}
        {vehicle.color.name}
      </p>
      {!loading && (
        <p className="mt-4 text-slate-300">
          {currentMileage.toLocaleString()} mi · {count('overdue')} overdue · {count('due-soon')}{' '}
          due soon
        </p>
      )}
    </section>
  );
}
