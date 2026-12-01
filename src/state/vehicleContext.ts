import { createContext, useContext } from 'react';
import type { VehicleConfig } from '@/data';
import type { VehicleStores } from '@/storage';

export interface VehicleContextValue {
  config: VehicleConfig;
  stores: VehicleStores;
}

export const VehicleContext = createContext<VehicleContextValue | null>(null);

export function useVehicleContext(): VehicleContextValue {
  const value = useContext(VehicleContext);
  if (!value) throw new Error('useVehicleContext must be used inside <VehicleProvider>');
  return value;
}
