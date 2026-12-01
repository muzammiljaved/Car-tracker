import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { todayIso } from '@/domain/dates';
import { parseMoney } from '@/domain/parse';
import {
  CAR_PLACEMENTS,
  WISHLIST_CATEGORIES,
  wishlistItemSchema,
  type CarPlacement,
  type WishlistCategory,
  type WishlistItem,
} from '@/domain/schemas';

type Draft = Omit<WishlistItem, 'id'>;

interface WishlistItemFormProps {
  /** Existing item to edit, or undefined to add a new one. */
  item?: WishlistItem;
  defaultCategory?: WishlistCategory;
  /** Starting values for a new item, e.g. from a mod advisor answer. */
  prefill?: Partial<Pick<WishlistItem, 'name' | 'category' | 'priceUsd' | 'notes'>>;
  onSave: (draft: Draft) => Promise<void>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
}

export function WishlistItemForm({
  item,
  defaultCategory = 'cosmetics',
  prefill,
  onSave,
  onDelete,
  onClose,
}: WishlistItemFormProps) {
  const [name, setName] = useState(item?.name ?? prefill?.name ?? '');
  const [category, setCategory] = useState<WishlistCategory>(
    item?.category ?? prefill?.category ?? defaultCategory,
  );
  const [price, setPrice] = useState(
    item ? String(item.priceUsd) : prefill?.priceUsd !== undefined ? String(prefill.priceUsd) : '',
  );
  const [url, setUrl] = useState(item?.url ?? '');
  const [notes, setNotes] = useState(item?.notes ?? prefill?.notes ?? '');
  const [status, setStatus] = useState<WishlistItem['status']>(item?.status ?? 'wishlist');
  const [boughtDate, setBoughtDate] = useState(item?.boughtDate ?? '');
  const [installedDate, setInstalledDate] = useState(item?.installedDate ?? '');
  const [photoUrl, setPhotoUrl] = useState(item?.photoUrl ?? '');
  const [placement, setPlacement] = useState<CarPlacement | ''>(item?.placement ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function handleSave() {
    const priceValue = parseMoney(price);
    const owned = status !== 'wishlist';
    const draft = {
      name,
      category,
      priceUsd: priceValue ?? Number.NaN,
      url: url.trim() || undefined,
      notes: notes.trim() || undefined,
      status,
      boughtDate: owned ? boughtDate || todayIso() : undefined,
      installedDate: status === 'installed' ? installedDate || todayIso() : undefined,
      createdDate: item?.createdDate ?? todayIso(),
      photoUrl: photoUrl.trim() || undefined,
      placement: placement || undefined,
      effect: item?.effect, // edited in the 3D garage (step 10)
    };

    // Same schema the storage layer uses, so the form and the saved data agree.
    const result = wishlistItemSchema.omit({ id: true }).safeParse(draft);
    if (!result.success) {
      const next: Record<string, string> = {};
      for (const issue of result.error.issues) next[String(issue.path[0])] ??= issue.message;
      if (next.priceUsd) next.priceUsd = 'Enter a price like 49.99';
      setErrors(next);
      return;
    }
    await onSave(result.data);
    onClose();
  }

  async function handleDelete() {
    if (!confirmDelete) return setConfirmDelete(true);
    await onDelete?.();
    onClose();
  }

  return (
    <Modal
      open
      title={item ? 'Edit item' : 'Add to wishlist'}
      onClose={onClose}
      footer={
        <>
          {onDelete && (
            <Button variant="danger" className="mr-auto" onClick={handleDelete}>
              {confirmDelete ? 'Tap again to delete' : 'Delete'}
            </Button>
          )}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={handleSave}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Name"
          className="sm:col-span-2"
          placeholder="e.g. Cold air intake"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          autoFocus
        />
        <SelectField
          label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value as WishlistCategory)}
        >
          {Object.entries(WISHLIST_CATEGORIES).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Price ($)"
          inputMode="decimal"
          placeholder="0.00"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          error={errors.priceUsd}
        />
        <TextField
          label="Link (optional)"
          className="sm:col-span-2"
          type="url"
          inputMode="url"
          placeholder="https://"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          error={errors.url}
        />
        <TextField
          label="Notes (optional)"
          className="sm:col-span-2"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <SelectField
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value as WishlistItem['status'])}
        >
          <option value="wishlist">Want to buy</option>
          <option value="bought">Bought</option>
          <option value="installed">Installed</option>
        </SelectField>
        {status !== 'wishlist' && (
          <TextField
            label="Bought on"
            type="date"
            value={boughtDate || todayIso()}
            onChange={(e) => setBoughtDate(e.target.value)}
            hint="Counts in Finances on this date"
            error={errors.boughtDate}
          />
        )}
        {status === 'installed' && (
          <TextField
            label="Installed on"
            type="date"
            value={installedDate || todayIso()}
            onChange={(e) => setInstalledDate(e.target.value)}
            error={errors.installedDate}
          />
        )}
      </div>

      <details className="mt-5 rounded-lg border border-line p-3">
        <summary className="cursor-pointer text-sm font-medium text-slate-300">
          3D garage (optional)
        </summary>
        <p className="mt-2 text-xs text-slate-500">
          Used later to show this mod as a clickable spot on the 3D car.
        </p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Where on the car"
            value={placement}
            onChange={(e) => setPlacement(e.target.value as CarPlacement | '')}
          >
            <option value="">Not shown on the car</option>
            {Object.entries(CAR_PLACEMENTS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Photo link"
            type="url"
            inputMode="url"
            placeholder="https://"
            value={photoUrl}
            onChange={(e) => setPhotoUrl(e.target.value)}
            error={errors.photoUrl}
          />
        </div>
      </details>
    </Modal>
  );
}
