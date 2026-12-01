import { describe, expect, it } from 'vitest';
import { carModels, getVehicleConfig, sampleWishlist, vehicles } from '.';

describe('car config files', () => {
  it('loads and validates every model and vehicle', () => {
    expect(carModels.size).toBeGreaterThan(0);
    expect(vehicles.length).toBeGreaterThan(0);
  });

  it('loads the seeded Elantra with its history', () => {
    const { vehicle, model, seedHistory } = getVehicleConfig('my-elantra');
    expect(model.specs.engine.horsepower).toBe(201);
    expect(vehicle.scheduleOverrides['oil-change']).toEqual({ remindAtMi: 7000, intervalMi: 7500 });
    expect(seedHistory).toHaveLength(14);
  });

  it('gives every service record a unique id', () => {
    for (const { seedHistory } of vehicles) {
      const ids = seedHistory.map((r) => r.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('loads valid sample wishlist items in every category', () => {
    const categories = new Set(sampleWishlist.map((i) => i.category));
    expect(categories).toEqual(new Set(['cosmetics', 'cleaning', 'performance']));
  });
});
