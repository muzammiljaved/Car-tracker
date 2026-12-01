import { describe, expect, it } from 'vitest';
import { wishlistItemSchema, type WishlistItem } from './schemas';
import { sortForDisplay, toggleBought, totalsByCategory, wishlistTotals } from './wishlist';

const item = (overrides: Partial<WishlistItem> = {}): WishlistItem => ({
  id: overrides.name ?? 'x',
  name: 'Item',
  category: 'cosmetics',
  priceUsd: 10,
  status: 'wishlist',
  createdDate: '2026-12-01',
  ...overrides,
});

describe('wishlistTotals', () => {
  it('splits total into bought and left (installed counts as bought)', () => {
    const totals = wishlistTotals([
      item({ priceUsd: 299.99 }),
      item({ priceUsd: 60, status: 'bought' }),
      item({ priceUsd: 150, status: 'installed' }),
    ]);
    expect(totals).toEqual({ total: 509.99, bought: 210, left: 299.99, count: 3, boughtCount: 2 });
  });

  it('adds money without floating-point drift', () => {
    expect(wishlistTotals([item({ priceUsd: 0.1 }), item({ priceUsd: 0.2 })]).total).toBe(0.3);
  });

  it('is all zeros for an empty list', () => {
    expect(wishlistTotals([])).toEqual({ total: 0, bought: 0, left: 0, count: 0, boughtCount: 0 });
  });

  it('totals each category, including empty ones', () => {
    const byCat = totalsByCategory([item({ category: 'cleaning', priceUsd: 25 })]);
    expect(byCat.cleaning.total).toBe(25);
    expect(byCat.performance.total).toBe(0);
  });
});

describe('toggleBought', () => {
  it('ticking records today as the purchase date', () => {
    expect(toggleBought(item(), '2026-12-01')).toEqual({
      status: 'bought',
      boughtDate: '2026-12-01',
      installedDate: undefined,
    });
  });

  it('unticking clears purchase and install info', () => {
    const installed = item({
      status: 'installed',
      boughtDate: '2026-10-01',
      installedDate: '2026-10-05',
    });
    expect(toggleBought(installed, '2026-12-01')).toEqual({
      status: 'wishlist',
      boughtDate: undefined,
      installedDate: undefined,
    });
  });
});

describe('sortForDisplay', () => {
  it('puts items still to buy first, newest first', () => {
    const sorted = sortForDisplay([
      item({ name: 'old', createdDate: '2026-01-01' }),
      item({ name: 'bought', status: 'bought', createdDate: '2026-12-01' }),
      item({ name: 'new', createdDate: '2026-11-01' }),
    ]);
    expect(sorted.map((i) => i.name)).toEqual(['new', 'old', 'bought']);
  });
});

describe('wishlist item validation', () => {
  it('accepts https links and rejects javascript: links', () => {
    expect(wishlistItemSchema.safeParse(item({ url: 'https://example.com/x' })).success).toBe(true);
    expect(wishlistItemSchema.safeParse(item({ url: 'javascript:alert(1)' })).success).toBe(false);
    expect(wishlistItemSchema.safeParse(item({ url: 'example.com' })).success).toBe(false);
  });

  it('rejects negative prices and blank names', () => {
    expect(wishlistItemSchema.safeParse(item({ priceUsd: -5 })).success).toBe(false);
    expect(wishlistItemSchema.safeParse(item({ name: '   ' })).success).toBe(false);
  });
});
