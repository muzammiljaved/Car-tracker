/** Wishlist rules: totals and the "bought" checkbox. Pure functions. */
import { WISHLIST_CATEGORIES, type WishlistCategory, type WishlistItem } from './schemas';

export const isBought = (item: Pick<WishlistItem, 'status'>) => item.status !== 'wishlist';

export interface Totals {
  total: number;
  bought: number;
  left: number;
  count: number;
  boughtCount: number;
}

/** Adds in cents, so 0.1 + 0.2 doesn't turn into 0.30000000000000004. */
const toCents = (usd: number) => Math.round(usd * 100);

export function wishlistTotals(items: WishlistItem[]): Totals {
  let totalCents = 0;
  let boughtCents = 0;
  let boughtCount = 0;
  for (const item of items) {
    totalCents += toCents(item.priceUsd);
    if (isBought(item)) {
      boughtCents += toCents(item.priceUsd);
      boughtCount += 1;
    }
  }
  return {
    total: totalCents / 100,
    bought: boughtCents / 100,
    left: (totalCents - boughtCents) / 100,
    count: items.length,
    boughtCount,
  };
}

export function totalsByCategory(items: WishlistItem[]): Record<WishlistCategory, Totals> {
  const categories = Object.keys(WISHLIST_CATEGORIES) as WishlistCategory[];
  return Object.fromEntries(
    categories.map((c) => [c, wishlistTotals(items.filter((i) => i.category === c))]),
  ) as Record<WishlistCategory, Totals>;
}

/**
 * The changes to save when the "bought" checkbox is ticked or unticked.
 * Ticking records today as the purchase date (it counts in Finances from then).
 * Unticking also clears any install info, since you can't install what you don't own.
 */
export function toggleBought(
  item: WishlistItem,
  today: string,
): Pick<WishlistItem, 'status' | 'boughtDate' | 'installedDate'> {
  if (isBought(item)) {
    return { status: 'wishlist', boughtDate: undefined, installedDate: undefined };
  }
  return { status: 'bought', boughtDate: item.boughtDate ?? today, installedDate: undefined };
}

/** Not-bought items first, then bought; newest first within each. */
export function sortForDisplay(items: WishlistItem[]): WishlistItem[] {
  return [...items].sort(
    (a, b) =>
      Number(isBought(a)) - Number(isBought(b)) || b.createdDate.localeCompare(a.createdDate),
  );
}
