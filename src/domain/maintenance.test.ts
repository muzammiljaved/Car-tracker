import { describe, expect, it } from 'vitest';
import { getVehicleConfig } from '@/data';
import {
  applyOverrides,
  findLastDone,
  getItemStatus,
  getMaintenanceStatuses,
  type MaintenanceContext,
} from './maintenance';
import type { ScheduleItem, ServiceRecord } from './schemas';

// Real data from the repo: the owner's Elantra on 2026-12-01 at 27,113 mi.
const { vehicle, model, seedHistory } = getVehicleConfig('my-elantra');
const schedule = applyOverrides(
  model.schedule.items,
  vehicle.scheduleOverrides,
  vehicle.assumedCoverage,
);
const ctx: MaintenanceContext = {
  currentMileage: 27113,
  today: '2026-12-01',
  deliveredMonth: vehicle.deliveredMonth,
};
const statusOf = (id: string, context = ctx, records = seedHistory) =>
  getItemStatus(schedule.find((item) => item.id === id)!, records, context);

describe('maintenance status for the seeded Elantra', () => {
  it('flags the never-replaced engine air filter as overdue', () => {
    const s = statusOf('engine-air-filter');
    expect(s.state).toBe('overdue');
    expect(s.lastDone).toBeNull();
    expect(s.dueAtMi).toBe(24000);
    expect(s.milesLeft).toBe(-3113);
  });

  it('counts the dealer multi-point inspection as an (assumed) intercooler hose check', () => {
    const s = statusOf('intercooler-hose');
    expect(s.lastDone).toEqual({ date: '2026-11-04', mileage: 26750, assumed: true });
    expect(s.dueAtMi).toBe(46750);
    expect(s.state).toBe('ok');
    expect(s.item.assumptionNote).toMatch(/assumed covered by dealer inspection/i);
  });

  it('marks factory-listed coverage as confirmed, not assumed', () => {
    expect(statusOf('inspections-8k').lastDone?.assumed).toBe(false);
    expect(statusOf('inspections-16k').lastDone?.assumed).toBe(true);
  });

  it('shows the cabin filter as due soon (last done DIY at 14,212 mi)', () => {
    const s = statusOf('cabin-air-filter');
    expect(s.state).toBe('due-soon');
    expect(s.dueAtMi).toBe(30212);
    expect(s.milesLeft).toBe(3099);
  });

  it("uses the owner's oil interval: remind at 7,000, overdue at 7,500", () => {
    expect(statusOf('oil-change').state).toBe('ok');
    expect(statusOf('oil-change').dueAtMi).toBe(26750 + 7500);
    expect(statusOf('oil-change', { ...ctx, currentMileage: 33749 }).state).toBe('ok');
    expect(statusOf('oil-change', { ...ctx, currentMileage: 33750 }).state).toBe('due-soon');
    expect(statusOf('oil-change', { ...ctx, currentMileage: 34250 }).state).toBe('overdue');
  });

  it('goes overdue on time even with few miles driven (whichever comes first)', () => {
    const s = statusOf('oil-change', { ...ctx, currentMileage: 27500, today: '2027-11-04' });
    expect(s.state).toBe('overdue');
    expect(s.trigger).toBe('time');
    expect(s.dueDate).toBe('2027-11-04');
  });

  it('marks items with no interval as unscheduled', () => {
    expect(statusOf('dct-fluid').state).toBe('unscheduled');
  });

  it('sorts the most urgent items first', () => {
    const states = getMaintenanceStatuses(schedule, seedHistory, ctx).map((s) => s.state);
    expect(states[0]).toBe('overdue');
    expect(states.at(-1)).toBe('unscheduled');
    const order = { overdue: 0, 'due-soon': 1, ok: 2, unscheduled: 3 };
    const ranks = states.map((s) => order[s]);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  });
});

describe('interval rules', () => {
  const record = (type: ServiceRecord['type'], date: string, mileage: number): ServiceRecord => ({
    id: `${type}-${date}`,
    date,
    mileage,
    type,
    provider: 'dealer',
    costUsd: 0,
  });

  it('switches from the first interval to the repeat interval once done', () => {
    const fresh = statusOf('drive-belts');
    expect(fresh.dueAtMi).toBe(48000);

    const after = statusOf('drive-belts', { ...ctx, currentMileage: 50000 }, [
      record('drive-belt-inspection', '2027-06-01', 48100),
    ]);
    expect(after.dueAtMi).toBe(48100 + 8000);
    expect(after.state).toBe('ok');
  });

  it('uses the latest record even if records are out of order', () => {
    const item = schedule.find((i) => i.id === 'oil-change')!;
    const last = findLastDone(item, [
      record('oil-change', '2026-08-08', 20029),
      record('oil-change', '2026-11-04', 26750),
      record('oil-change', '2026-03-09', 6852),
    ]);
    expect(last?.record.mileage).toBe(26750);
  });

  it('prefers a confirmed record over an assumed one from the same visit', () => {
    const item: ScheduleItem = {
      id: 'hose',
      name: 'Hose',
      action: 'inspect',
      intervalMi: 20000,
      completedBy: ['intercooler-hose-inspection'],
      assumedCompletedBy: ['multi-point-inspection'],
    };
    const visit = [
      record('multi-point-inspection', '2026-11-04', 26750),
      record('intercooler-hose-inspection', '2026-11-04', 26750),
    ];
    expect(findLastDone(item, visit)?.assumed).toBe(false);
    expect(findLastDone(item, [...visit].reverse())?.assumed).toBe(false);
    // A later assumed record still wins over an older confirmed one.
    const later = [...visit, record('multi-point-inspection', '2027-05-01', 34000)];
    expect(findLastDone(item, later)).toMatchObject({ assumed: true, record: { mileage: 34000 } });
  });

  it('lets owner overrides replace factory intervals', () => {
    const items: ScheduleItem[] = [
      { id: 'x', name: 'X', action: 'replace', intervalMi: 8000, completedBy: ['other'] },
    ];
    expect(applyOverrides(items, { x: { intervalMi: 5000 } })[0].intervalMi).toBe(5000);
    expect(applyOverrides(items, {})[0].intervalMi).toBe(8000);
  });

  it('treats null as "no limit" and a missing field as "keep factory"', () => {
    const items: ScheduleItem[] = [
      {
        id: 'x',
        name: 'X',
        action: 'replace',
        intervalMi: 8000,
        intervalMonths: 12,
        completedBy: ['other'],
      },
    ];
    // Round-trip through JSON like localStorage does.
    const saved = JSON.parse(JSON.stringify({ x: { intervalMonths: null, remindAtMi: 6000 } }));
    const [merged] = applyOverrides(items, saved);
    expect(merged.intervalMonths).toBeUndefined();
    expect(merged.intervalMi).toBe(8000);
    expect(merged.remindAtMi).toBe(6000);
  });

  it('defaults "due soon" to 80% of the interval', () => {
    const item: ScheduleItem = {
      id: 'x',
      name: 'X',
      action: 'replace',
      intervalMi: 10000,
      completedBy: ['other'],
    };
    const at = (currentMileage: number) =>
      getItemStatus(item, [], { ...ctx, currentMileage }).state;
    expect(at(7999)).toBe('ok');
    expect(at(8000)).toBe('due-soon');
    expect(at(10000)).toBe('overdue');
  });
});
