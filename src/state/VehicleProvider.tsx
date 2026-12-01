import { useMemo, type ReactNode } from 'react';
import { getVehicleConfig } from '@/data';
import { createVehicleStores, getBrowserStorage } from '@/storage';
import { VehicleContext } from './vehicleContext';

/**
 * Makes the selected car's config and data stores available to every page
 * (React "context"), so components never create stores or touch storage directly.
 */
export function VehicleProvider({
  vehicleId,
  children,
}: {
  vehicleId: string;
  children: ReactNode;
}) {
  const value = useMemo(() => {
    const config = getVehicleConfig(vehicleId);
    return { config, stores: createVehicleStores(config, getBrowserStorage()) };
  }, [vehicleId]);

  return <VehicleContext.Provider value={value}>{children}</VehicleContext.Provider>;
}
