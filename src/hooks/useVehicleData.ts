/**
 * Hooks pages use to read and change the current car's data.
 * They join three layers: config (data/), saved data (storage/) and rules (domain/).
 */
import { useCallback, useMemo } from 'react';
import { todayIso } from '@/domain/dates';
import { applyOverrides, getMaintenanceStatuses } from '@/domain/maintenance';
import { estimateMilesPerDay, getCurrentMileage } from '@/domain/mileage';
import type { ScheduleOverride } from '@/domain/schemas';
import { useVehicleContext } from '@/state/vehicleContext';
import { useCollection, useDocument } from './useStore';

/** Static config for the current car: model specs, schedule and owner details. */
export function useVehicle() {
  return useVehicleContext().config;
}

export function useServiceLog() {
  const { services } = useVehicleContext().stores;
  const { data, loading, error } = useCollection(services);
  return {
    records: data ?? [],
    loading,
    error,
    add: services.add,
    update: services.update,
    remove: services.remove,
  };
}

export function useRecommendations() {
  const { recommendations } = useVehicleContext().stores;
  const { data, loading, error } = useCollection(recommendations);
  return {
    recommendations: data ?? [],
    loading,
    error,
    add: recommendations.add,
    update: recommendations.update,
    remove: recommendations.remove,
  };
}

export function useWishlist() {
  const { wishlist } = useVehicleContext().stores;
  const { data, loading, error } = useCollection(wishlist);
  return {
    items: data ?? [],
    loading,
    error,
    add: wishlist.add,
    update: wishlist.update,
    remove: wishlist.remove,
  };
}

export function useMileage() {
  const { stores } = useVehicleContext();
  const readings = useCollection(stores.mileage);
  const services = useCollection(stores.services);

  const current = useMemo(
    () => getCurrentMileage(readings.data ?? [], services.data ?? []),
    [readings.data, services.data],
  );

  /** Average miles per day recently, for "due around <date>" estimates. */
  const milesPerDay = useMemo(
    () => estimateMilesPerDay([...(readings.data ?? []), ...(services.data ?? [])]),
    [readings.data, services.data],
  );

  const addReading = useCallback(
    (mileage: number, date: string = todayIso()) => stores.mileage.add({ mileage, date }),
    [stores.mileage],
  );

  return {
    current,
    milesPerDay,
    readings: readings.data ?? [],
    loading: readings.loading || services.loading,
    error: readings.error ?? services.error,
    addReading,
    removeReading: stores.mileage.remove,
  };
}

export function useScheduleOverrides() {
  const { config, stores } = useVehicleContext();
  const { data, loading, error } = useDocument(stores.scheduleOverrides);
  const overrides = useMemo(() => data ?? {}, [data]);

  /** Change one item's intervals. Pass `null` to go back to the defaults. */
  const setOverride = useCallback(
    async (itemId: string, override: ScheduleOverride | null) => {
      const next = { ...(await stores.scheduleOverrides.get()) };
      if (override === null) {
        const fromConfig = config.vehicle.scheduleOverrides[itemId];
        if (fromConfig) next[itemId] = fromConfig;
        else delete next[itemId];
      } else {
        next[itemId] = override;
      }
      await stores.scheduleOverrides.set(next);
    },
    [config, stores.scheduleOverrides],
  );

  return { overrides, loading, error, setOverride };
}

/** Every schedule item's due status at the current mileage, most urgent first. */
export function useMaintenanceStatuses() {
  const { vehicle, model } = useVehicle();
  const serviceLog = useServiceLog();
  const mileage = useMileage();
  const { overrides, loading: overridesLoading } = useScheduleOverrides();

  const schedule = useMemo(
    () => applyOverrides(model.schedule.items, overrides, vehicle.assumedCoverage),
    [model.schedule.items, overrides, vehicle.assumedCoverage],
  );

  const today = todayIso();
  const currentMileage = mileage.current?.mileage ?? 0;
  const statuses = useMemo(
    () =>
      getMaintenanceStatuses(schedule, serviceLog.records, {
        currentMileage,
        today,
        deliveredMonth: vehicle.deliveredMonth,
      }),
    [schedule, serviceLog.records, currentMileage, today, vehicle.deliveredMonth],
  );

  return {
    statuses,
    schedule,
    currentMileage,
    loading: serviceLog.loading || mileage.loading || overridesLoading,
  };
}
