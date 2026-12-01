import { useEffect, useState } from 'react';
import { ApiError, readInvoice } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import type { InvoiceReadResponse } from '@/domain/aiContract';
import { prepareImageForUpload } from '@/lib/image';

interface PhotoImportProps {
  onClose: () => void;
  /** Continue to an empty visit form. */
  onFillByHand: () => void;
  /** The AI read the invoice: open the visit form pre-filled for review. */
  onRead: (result: InvoiceReadResponse) => void;
}

type Status = { kind: 'idle' } | { kind: 'reading' } | { kind: 'error'; message: string };

/**
 * "Add from photo": take or choose an invoice photo, let AI read it, then review
 * the result in the normal visit form. The photo lives only in this dialog's
 * memory: it's shrunk and stripped of metadata before upload, never saved, and
 * dropped when the dialog closes.
 */
export function PhotoImport({ onClose, onFillByHand, onRead }: PhotoImportProps) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  // Temporary in-memory URL for the preview, freed when the photo changes or the dialog closes.
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function handleRead() {
    if (!file) return;
    setStatus({ kind: 'reading' });
    try {
      const image = await prepareImageForUpload(file);
      const result = await readInvoice(image);
      onRead(result);
    } catch (error) {
      const message =
        error instanceof ApiError || error instanceof Error
          ? error.message
          : "Couldn't read the invoice.";
      setStatus({ kind: 'error', message });
    }
  }

  const reading = status.kind === 'reading';

  return (
    <Modal
      open
      title="Add from invoice photo"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onFillByHand} disabled={reading} className="mr-auto">
            Fill in by hand
          </Button>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={handleRead} disabled={!file || reading}>
            {reading ? 'Reading…' : 'Read invoice'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-400">
          Take or choose a photo of a service invoice. AI reads the date, mileage, services, costs
          and recommendations, then fills in the form for you to check.{' '}
          <strong className="text-slate-200">Nothing is saved until you press Save.</strong>
        </p>

        <label
          className={`relative flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line p-6 text-center hover:border-slate-500 focus-within:border-accent ${reading ? 'pointer-events-none opacity-60' : ''}`}
        >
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
            disabled={reading}
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setStatus({ kind: 'idle' });
            }}
          />
        </label>

        <div role="status" aria-live="polite">
          {reading && (
            <p className="flex items-center gap-3 text-sm text-slate-300">
              <span className="size-4 animate-spin rounded-full border-2 border-slate-600 border-t-accent" />
              Reading your invoice… this usually takes 5–15 seconds.
            </p>
          )}
          {status.kind === 'error' && (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
              {status.message} You can try another photo or fill in the form by hand.
            </p>
          )}
        </div>

        <p className="text-xs text-slate-500">
          🔒 The photo is shrunk and its hidden data (location, camera, time) removed before it's
          sent. It's never stored. Only service details are kept. Names, addresses, phone numbers
          and VINs are not saved.
        </p>
      </div>
    </Modal>
  );
}
