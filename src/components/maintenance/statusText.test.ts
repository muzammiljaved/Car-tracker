import { describe, expect, it } from 'vitest';
import type { ItemStatus } from '@/domain/maintenance';
import { dueLine, headline, lastDoneLine } from './statusText';

const base: ItemStatus = {
  item: { id: 'x', name: 'X', action: 'replace', completedBy: [] },
  state: 'ok',
  lastDone: { date: '2026-11-04', mileage: 26750, assumed: false },
  dueAtMi: 34250,
  milesLeft: 7137,
  dueDate: '2027-11-04',
  daysLeft: 338,
  trigger: 'mileage',
};

describe('status text', () => {
  it('describes an OK item', () => {
    expect(headline(base)).toBe('7,137 mi left');
    expect(dueLine(base)).toBe('Due at 34,250 mi or Nov 4, 2027');
    expect(lastDoneLine(base)).toBe('Last done Nov 4, 2026 at 26,750 mi');
  });

  it('describes overdue by miles and by time', () => {
    expect(headline({ ...base, state: 'overdue', milesLeft: -3113 })).toBe('Overdue by 3,113 mi');
    expect(headline({ ...base, state: 'overdue', trigger: 'time', daysLeft: -1 })).toBe(
      'Overdue by 1 day',
    );
  });

  it('only names the limit that was actually passed when overdue', () => {
    const byMiles = { ...base, state: 'overdue' as const, milesLeft: -3113, dueAtMi: 24000 };
    expect(dueLine(byMiles)).toBe('Was due at 24,000 mi');
    const byTime = { ...base, state: 'overdue' as const, trigger: 'time' as const, daysLeft: -5 };
    expect(dueLine(byTime)).toBe('Was due at Nov 4, 2027');
  });

  it('says "never recorded" for items with no history', () => {
    expect(lastDoneLine({ ...base, lastDone: null })).toBe('Never recorded');
  });
});
