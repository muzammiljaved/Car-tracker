import { describe, expect, it } from 'vitest';
import { getVehicleConfig } from '@/data';
import type { VisitDraft } from './schemas';
import { checkVisit, groupIntoVisits, visitToRecords, visitTotal } from './visit';

const { seedHistory } = getVehicleConfig('my-elantra');
const existing = {
  services: seedHistory,
  readings: [{ id: 'r', date: '2026-11-29', mileage: 27113 }],
};
const TODAY = '2026-12-01';

const draft = (overrides: Partial<VisitDraft> = {}): VisitDraft => ({
  date: '2027-02-10',
  mileage: 33600,
  provider: 'dealer',
  services: [{ type: 'oil-change', costUsd: 0 }],
  recommendations: [],
  ...overrides,
});
const codes = (d: VisitDraft) => checkVisit(d, existing, TODAY).map((w) => w.code);

describe('checkVisit', () => {
  it('has no warnings for a normal new visit', () => {
    expect(codes(draft())).toEqual(['future-date']); // Feb 2027 is after "today"
    expect(codes(draft({ date: '2026-12-01', mileage: 27200 }))).toEqual([]);
  });

  it('catches the Nov 4 invoice that printed 20,029 mi', () => {
    const nov4 = draft({ date: '2026-11-04', mileage: 20029, services: [] });
    const warnings = checkVisit(nov4, existing, TODAY);
    expect(warnings[0].code).toBe('mileage-same-as-earlier');
    expect(warnings[0].message).toContain('Aug 8, 2026');
  });

  it('warns when mileage is lower than an earlier record', () => {
    const [warning] = checkVisit(draft({ date: '2026-12-01', mileage: 19000 }), existing, TODAY);
    expect(warning.code).toBe('mileage-lower-than-earlier');
    expect(warning.message).toContain('27,113 mi'); // compared with the highest earlier value
  });

  it('warns when a backfilled visit has more miles than a later record', () => {
    expect(codes(draft({ date: '2026-07-01', mileage: 21000 }))).toContain(
      'mileage-higher-than-later',
    );
  });

  it('flags a service type already logged that day', () => {
    const repeat = draft({
      date: '2026-11-04',
      mileage: 26750,
      services: [{ type: 'oil-change', costUsd: 0 }],
    });
    expect(codes(repeat)).toContain('possible-duplicate');
  });
});

describe('visitToRecords', () => {
  it('creates one service record per line and open recommendations', () => {
    const { services, recommendations } = visitToRecords(
      draft({
        services: [
          { type: 'oil-change', costUsd: 0, notes: '  0W-20  ' },
          { type: 'tire-rotation', costUsd: null, notes: '' },
        ],
        recommendations: [{ description: ' Engine air filter ', serviceType: 'engine-air-filter' }],
      }),
    );
    expect(services).toEqual([
      {
        date: '2027-02-10',
        mileage: 33600,
        provider: 'dealer',
        type: 'oil-change',
        costUsd: 0,
        notes: '0W-20',
      },
      {
        date: '2027-02-10',
        mileage: 33600,
        provider: 'dealer',
        type: 'tire-rotation',
        costUsd: null,
      },
    ]);
    expect(recommendations).toEqual([
      {
        date: '2027-02-10',
        mileage: 33600,
        description: 'Engine air filter',
        serviceType: 'engine-air-filter',
        status: 'open',
      },
    ]);
  });
});

describe('groupIntoVisits', () => {
  it('groups the seed history into visits, newest first', () => {
    const visits = groupIntoVisits(seedHistory);
    expect(visits.map((v) => v.date)).toEqual([
      '2026-11-04',
      '2026-08-08',
      '2026-06-08',
      '2026-06-08', // dealer visit + DIY cabin filter
      '2026-03-09',
    ]);
    expect(visits[0].records).toHaveLength(4);
  });

  it('keeps a DIY job on the same day as a dealer visit separate', () => {
    const june = groupIntoVisits(seedHistory).filter((v) => v.date === '2026-06-08');
    expect(june.map((v) => v.provider).sort()).toEqual(['dealer', 'diy']);
  });

  it('totals known costs and reports null only when nothing has a cost', () => {
    const diy = groupIntoVisits(seedHistory).find((v) => v.provider === 'diy')!;
    expect(visitTotal(diy.records)).toBeNull();
    expect(visitTotal(groupIntoVisits(seedHistory)[0].records)).toBe(0);
  });
});
