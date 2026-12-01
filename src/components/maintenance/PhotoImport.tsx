import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

interface PhotoImportProps {
  onClose: () => void;
  /** Continue to the visit form (empty for now; pre-filled by AI in step 7). */
  onFillByHand: () => void;
}

/**
 * "Add from photo": pick or take a photo of an invoice.
 * The photo stays in browser memory only (an object URL) and is never saved.
 * Reading it with AI is wired up in step 7; for now the owner continues by hand.
 */
export function PhotoImport({ onClose, onFillByHand }: PhotoImportProps) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Create a temporary in-memory URL for the preview, and free it afterwards.
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <Modal
      open
      title="Add from invoice photo"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={onFillByHand}>
            Fill in by hand
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-400">
          Take or choose a photo of a service invoice. AI will read the date, mileage, services,
          costs and recommendations, then fill in the form for you to check.{' '}
          <strong className="text-slate-200">Nothing is saved until you press Save.</strong>
        </p>

        <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line p-6 text-center hover:border-slate-500 focus-within:border-accent">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Selected invoice"
              className="max-h-64 rounded-lg object-contain"
            />
          ) : (
            <>
              <span className="text-3xl" aria-hidden="true">
                📄
              </span>
              <span className="text-sm text-slate-300">Tap to take or choose a photo</span>
            </>
          )}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>

        {file && (
          <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
            Reading invoices with AI isn't connected yet. It's coming in a later update. For now,
            use <strong>Fill in by hand</strong> and copy the details from your photo.
          </p>
        )}

        <p className="text-xs text-slate-500">
          🔒 The photo is never stored. Only service details (date, mileage, services, costs,
          recommendations) are kept. Names, addresses, phone numbers and VINs are not saved.
        </p>
      </div>
    </Modal>
  );
}
