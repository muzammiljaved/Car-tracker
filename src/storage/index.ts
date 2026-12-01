/**
 * The one place that decides where each vehicle's data is stored.
 *
 * To move to a real database later, write e.g. `createSupabaseCollection`
 * with the same interface and use it here. Nothing else in the app changes.
 */
import { z } from 'zod';
import type { VehicleConfig } from '@/data';
import {
  mileageReadingSchema,
  recommendationSchema,
  scheduleOverrideSchema,
  serviceRecordSchema,
  wishlistItemSchema,
  type MileageReading,
  type Recommendation,
  type ScheduleOverride,
  type ServiceRecord,
  type WishlistItem,
} from '@/domain/schemas';
import { createLocalCollection, createLocalDocument, type KeyValueStorage } from './localStorage';
import type { Collection, DocumentStore } from './repository';

export interface VehicleStores {
  services: Collection<ServiceRecord>;
  mileage: Collection<MileageReading>;
  recommendations: Collection<Recommendation>;
  wishlist: Collection<WishlistItem>;
  scheduleOverrides: DocumentStore<Record<string, ScheduleOverride>>;
}

export function createVehicleStores(
  { vehicle, seedHistory }: VehicleConfig,
  storage: KeyValueStorage,
): VehicleStores {
  const key = (name: string) => `car-tracker:${vehicle.id}:${name}`;

  return {
    services: createLocalCollection({
      storage,
      key: key('services'),
      schema: serviceRecordSchema,
      seed: seedHistory,
      label: 'Service record',
    }),
    mileage: createLocalCollection({
      storage,
      key: key('mileage'),
      schema: mileageReadingSchema,
      seed: [
        {
          id: 'starting-mileage',
          date: vehicle.startingMileage.asOf,
          mileage: vehicle.startingMileage.mileage,
        },
      ],
      label: 'Mileage reading',
    }),
    recommendations: createLocalCollection({
      storage,
      key: key('recommendations'),
      schema: recommendationSchema,
      label: 'Recommendation',
    }),
    wishlist: createLocalCollection({
      storage,
      key: key('wishlist'),
      schema: wishlistItemSchema,
      label: 'Wishlist item',
    }),
    scheduleOverrides: createLocalDocument({
      storage,
      key: key('schedule-overrides'),
      schema: z.record(scheduleOverrideSchema),
      defaultValue: vehicle.scheduleOverrides,
    }),
  };
}

export type { Collection, DocumentStore } from './repository';
export { getBrowserStorage } from './localStorage';
