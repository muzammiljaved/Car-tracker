/**
 * Loads every car config file and checks it against the schemas.
 *
 * `import.meta.glob` (a Vite feature) finds files by pattern at build time, so
 * adding a new car is just adding a folder:
 *   data/models/<model-id>/specs.json + schedule.json   (facts about the model)
 *   data/vehicles/<vehicle-id>/vehicle.json + service-history.json   (one owned car)
 * No page or component needs to change.
 */
import { z } from 'zod';
import {
  carModelSchema,
  maintenanceScheduleSchema,
  serviceRecordSchema,
  vehicleSchema,
  type CarModel,
  type MaintenanceSchedule,
  type ServiceRecord,
  type Vehicle,
  type WishlistItem,
  wishlistItemSchema,
} from '@/domain/schemas';
import sampleWishlistJson from './sample-wishlist.json';

type JsonFiles = Record<string, unknown>;

const specFiles: JsonFiles = import.meta.glob('./models/*/specs.json', {
  eager: true,
  import: 'default',
});
const scheduleFiles: JsonFiles = import.meta.glob('./models/*/schedule.json', {
  eager: true,
  import: 'default',
});
const vehicleFiles: JsonFiles = import.meta.glob('./vehicles/*/vehicle.json', {
  eager: true,
  import: 'default',
});
const historyFiles: JsonFiles = import.meta.glob('./vehicles/*/service-history.json', {
  eager: true,
  import: 'default',
});

/** Validate one file and fail loudly with the file path if it doesn't match. */
function parse<S extends z.ZodTypeAny>(schema: S, data: unknown, path: string): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new Error(`Invalid car config in ${path}:\n${result.error.toString()}`);
  }
  return result.data;
}

/** "./models/hyundai-elantra-n-line-2025/specs.json" -> "hyundai-elantra-n-line-2025" */
const folderOf = (path: string) => path.split('/')[2];

export interface CarModelConfig {
  specs: CarModel;
  schedule: MaintenanceSchedule;
}

export interface VehicleConfig {
  vehicle: Vehicle;
  model: CarModelConfig;
  /** Starting service history (later the saved log replaces this). */
  seedHistory: ServiceRecord[];
}

function loadModels(): Map<string, CarModelConfig> {
  const models = new Map<string, CarModelConfig>();
  for (const [path, raw] of Object.entries(specFiles)) {
    const folder = folderOf(path);
    const schedulePath = `./models/${folder}/schedule.json`;
    if (!(schedulePath in scheduleFiles)) {
      throw new Error(`Missing ${schedulePath}`);
    }
    const specs = parse(carModelSchema, raw, path);
    const schedule = parse(maintenanceScheduleSchema, scheduleFiles[schedulePath], schedulePath);
    if (specs.id !== folder || schedule.modelId !== folder) {
      throw new Error(`Model id in ${folder}/ must match its folder name`);
    }
    models.set(folder, { specs, schedule });
  }
  return models;
}

function loadVehicles(models: Map<string, CarModelConfig>): VehicleConfig[] {
  return Object.entries(vehicleFiles).map(([path, raw]) => {
    const vehicle = parse(vehicleSchema, raw, path);
    const model = models.get(vehicle.modelId);
    if (!model) throw new Error(`${path} uses unknown modelId "${vehicle.modelId}"`);

    const historyPath = `./vehicles/${folderOf(path)}/service-history.json`;
    const seedHistory = parse(
      z.array(serviceRecordSchema),
      historyFiles[historyPath] ?? [],
      historyPath,
    );

    const knownItems = new Set(model.schedule.items.map((item) => item.id));
    const referencedItems = [
      ...Object.keys(vehicle.scheduleOverrides),
      ...Object.keys(vehicle.assumedCoverage),
    ];
    for (const itemId of referencedItems) {
      if (!knownItems.has(itemId)) throw new Error(`${path} refers to unknown item "${itemId}"`);
    }
    return { vehicle, model, seedHistory };
  });
}

export const carModels = loadModels();
export const vehicles = loadVehicles(carModels);

export function getVehicleConfig(vehicleId: string): VehicleConfig {
  const config = vehicles.find((v) => v.vehicle.id === vehicleId);
  if (!config) throw new Error(`No vehicle with id "${vehicleId}"`);
  return config;
}

/** The car shown in the app. Only one for now; a car picker can come later. */
export const DEFAULT_VEHICLE_ID = 'my-elantra';

// ---------------------------------------------------------------------------
// Sample wishlist: optional starter items the owner can load from the empty state.
// ---------------------------------------------------------------------------

/** Sample items without id/dates; the store and caller fill those in. */
export const sampleWishlist: Omit<WishlistItem, 'id' | 'status' | 'createdDate'>[] = parse(
  z.array(wishlistItemSchema.omit({ id: true, status: true, createdDate: true })),
  sampleWishlistJson,
  './sample-wishlist.json',
);
