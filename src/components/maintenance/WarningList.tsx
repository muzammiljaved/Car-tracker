import type { VisitWarning } from '@/domain/visit';

/** Yellow "double-check this" notes. They never block saving. */
export function WarningList({ warnings }: { warnings: VisitWarning[] }) {
  if (warnings.length === 0) return null;
  return (
    <div role="status" className="space-y-2">
      {warnings.map((w) => (
        <p
          key={w.code}
          className="flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200"
        >
          <span aria-hidden="true">⚠️</span>
          <span>{w.message}</span>
        </p>
      ))}
    </div>
  );
}
