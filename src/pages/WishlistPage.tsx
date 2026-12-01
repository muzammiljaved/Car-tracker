import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { WishlistItemForm } from '@/components/wishlist/WishlistItemForm';
import { WishlistItemRow } from '@/components/wishlist/WishlistItemRow';
import { WishlistTotals } from '@/components/wishlist/WishlistTotals';
import { ModAdvisor } from '@/components/wishlist/ModAdvisor';
import type { AdvisorAnswer } from '@/domain/aiContract';
import { formatGain, formatUsd, formatUsdRange } from '@/domain/format';
import { sampleWishlist } from '@/data';
import { todayIso } from '@/domain/dates';
import { WISHLIST_CATEGORIES, type WishlistCategory, type WishlistItem } from '@/domain/schemas';
import { sortForDisplay, toggleBought, totalsByCategory, wishlistTotals } from '@/domain/wishlist';
import { useVehicle, useWishlist } from '@/hooks/useVehicleData';

type Dialog =
  | { kind: 'none' }
  | { kind: 'add'; category: WishlistCategory; prefill?: AdvisorPrefill }
  | { kind: 'edit'; item: WishlistItem };

type AdvisorPrefill = Pick<WishlistItem, 'name' | 'category' | 'priceUsd' | 'notes'>;

/** Turns an advisor answer into starting values for a new wishlist item. */
function prefillFromAnswer(answer: AdvisorAnswer): AdvisorPrefill {
  const parts = [
    answer.horsepowerGain && `${formatGain(answer.horsepowerGain, 'hp')}`,
    answer.costUsd && `cost ${formatUsdRange(answer.costUsd)}`,
  ].filter(Boolean);
  return {
    name: answer.partName,
    category: answer.category,
    priceUsd: answer.costUsd ? Math.round((answer.costUsd.min + answer.costUsd.max) / 2) : 0,
    notes: `AI estimate: ${parts.join(', ') || 'see advisor'}. Price is a midpoint guess.`,
  };
}

const CATEGORY_ICON: Record<WishlistCategory, string> = {
  cosmetics: '✨',
  cleaning: '🧽',
  performance: '🏁',
};

export default function WishlistPage() {
  const wishlist = useWishlist();
  const { model } = useVehicle();
  const ownedMods = wishlist.items.filter((i) => i.status !== 'wishlist').map((i) => i.name);
  const [dialog, setDialog] = useState<Dialog>({ kind: 'none' });
  const close = () => setDialog({ kind: 'none' });

  const totals = wishlistTotals(wishlist.items);
  const byCategory = totalsByCategory(wishlist.items);
  const categories = Object.entries(WISHLIST_CATEGORIES) as [WishlistCategory, string][];

  async function loadSamples() {
    for (const sample of sampleWishlist) {
      await wishlist.add({ ...sample, status: 'wishlist', createdDate: todayIso() });
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Wishlist</h1>
          <p className="mt-1 text-slate-400">Parts and products you want for the car.</p>
        </div>
        <Button variant="primary" onClick={() => setDialog({ kind: 'add', category: 'cosmetics' })}>
          + Add item
        </Button>
      </header>

      {!wishlist.loading && wishlist.items.length === 0 ? (
        <Card className="p-6 text-center">
          <p className="text-slate-300">Your wishlist is empty.</p>
          <p className="mt-1 text-sm text-slate-500">
            Add your first item, or load a few sample mods to see how it works. You can edit or
            delete them afterwards.
          </p>
          <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
            <Button onClick={loadSamples}>Load sample items</Button>
            <Button
              variant="primary"
              onClick={() => setDialog({ kind: 'add', category: 'cosmetics' })}
            >
              + Add item
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <WishlistTotals totals={totals} />
          <ModAdvisor
            specs={model.specs}
            ownedMods={ownedMods}
            onAddToWishlist={(answer) =>
              setDialog({
                kind: 'add',
                category: answer.category,
                prefill: prefillFromAnswer(answer),
              })
            }
          />

          {categories.map(([category, label]) => {
            const items = sortForDisplay(wishlist.items.filter((i) => i.category === category));
            const sub = byCategory[category];
            return (
              <section key={category} aria-labelledby={`cat-${category}`}>
                <div className="mb-2 flex items-end justify-between gap-2">
                  <h2 id={`cat-${category}`} className="text-lg font-semibold text-white">
                    <span aria-hidden="true">{CATEGORY_ICON[category]}</span> {label}
                  </h2>
                  <p className="text-sm text-slate-400 tabular-nums">
                    {formatUsd(sub.left)} left of {formatUsd(sub.total)}
                  </p>
                </div>
                <Card>
                  {items.length > 0 ? (
                    <ul className="divide-y divide-line">
                      {items.map((item) => (
                        <WishlistItemRow
                          key={item.id}
                          item={item}
                          onToggleBought={() =>
                            wishlist.update(item.id, toggleBought(item, todayIso()))
                          }
                          onEdit={() => setDialog({ kind: 'edit', item })}
                        />
                      ))}
                    </ul>
                  ) : (
                    <p className="px-4 py-3 text-sm text-slate-500">Nothing here yet.</p>
                  )}
                  <div className="border-t border-line px-2 py-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDialog({ kind: 'add', category })}
                    >
                      + Add to {label.toLowerCase()}
                    </Button>
                  </div>
                </Card>
              </section>
            );
          })}
        </>
      )}

      {dialog.kind === 'add' && (
        <WishlistItemForm
          defaultCategory={dialog.category}
          prefill={dialog.prefill}
          onSave={async (draft) => {
            await wishlist.add(draft);
          }}
          onClose={close}
        />
      )}
      {dialog.kind === 'edit' && (
        <WishlistItemForm
          item={dialog.item}
          onSave={async (draft) => {
            await wishlist.update(dialog.item.id, draft);
          }}
          onDelete={() => wishlist.remove(dialog.item.id)}
          onClose={close}
        />
      )}
    </div>
  );
}
