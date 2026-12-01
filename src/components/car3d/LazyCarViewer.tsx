import { lazy, Suspense } from 'react';
import type { CarViewerProps } from './CarViewer';

// Code-splitting: the 3D libraries (~1 MB) download only when this is shown,
// so the rest of the app opens fast.
const CarViewer = lazy(() => import('./CarViewer'));

export function LazyCarViewer(props: CarViewerProps) {
  return (
    <Suspense
      fallback={
        <div className="grid h-full place-items-center">
          <div className="size-8 animate-spin rounded-full border-2 border-slate-600 border-t-accent" />
          <span className="sr-only">Loading 3D view…</span>
        </div>
      }
    >
      <CarViewer {...props} />
    </Suspense>
  );
}
