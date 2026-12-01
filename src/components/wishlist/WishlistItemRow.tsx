import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatUsd } from '@/domain/format';
import type { WishlistItem } from '@/domain/schemas';
import { isBought } from '@/domain/wishlist';

interface WishlistItemRowProps {
  item: WishlistItem;
  onToggleBought: () => void;
  onEdit: () => void;
}

export function WishlistItemRow({ item, onToggleBought, onEdit }: WishlistItemRowProps) {
  const bought = isBought(item);
  const checkboxId = `bought-${item.id}`;

  return (
    <li className="flex items-start gap-3 px-4 py-3">
      {/* The whole 44px square is tappable, not just the small box. */}
      <label
        htmlFor={checkboxId}
        className="-m-2 grid size-11 shrink-0 cursor-pointer place-items-center"
      >
        <input
          id={checkboxId}
          type="checkbox"
          checked={bought}
          onChange={onToggleBought}
          className="size-5 cursor-pointer accent-emerald-500"
        />
        <span className="sr-only">Bought: {item.name}</span>
      </label>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span
            className={`font-medium break-words ${bought ? 'text-slate-400' : 'text-slate-100'}`}
          >
            {item.name}
          </span>
          {item.status === 'installed' && <Badge tone="green">Installed</Badge>}
          {item.status === 'bought' && <Badge tone="blue">Bought</Badge>}
        </div>
        {item.notes && <p className="mt-0.5 text-sm break-words text-slate-500">{item.notes}</p>}
        {item.url && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer" // the opened page can't control this tab
            className="mt-1 inline-block max-w-full truncate text-sm text-sky-400 hover:underline"
          >
            {new URL(item.url).hostname.replace(/^www\./, '')} ↗
          </a>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1">
        <span
          className={`font-medium tabular-nums ${bought ? 'text-slate-500' : 'text-slate-200'}`}
        >
          {formatUsd(item.priceUsd)}
        </span>
        <Button size="sm" variant="ghost" onClick={onEdit} aria-label={`Edit ${item.name}`}>
          Edit
        </Button>
      </div>
    </li>
  );
}
