import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatDate, formatMiles, formatUsd } from '@/domain/format';
import { SERVICE_TYPES, type ServiceRecord } from '@/domain/schemas';
import { groupIntoVisits, visitTotal } from '@/domain/visit';

const PROVIDER_LABEL: Record<ServiceRecord['provider'], string> = {
  dealer: 'Dealer',
  shop: 'Shop',
  diy: 'DIY',
};

interface ServiceHistoryProps {
  records: ServiceRecord[];
  onEdit: (record: ServiceRecord) => void;
}

export function ServiceHistory({ records, onEdit }: ServiceHistoryProps) {
  if (records.length === 0) {
    return <Card className="p-4 text-sm text-slate-400">No services logged yet.</Card>;
  }

  return (
    <ol className="space-y-3">
      {groupIntoVisits(records).map((visit) => (
        <li key={visit.key}>
          <Card>
            <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line px-4 py-3">
              <h3 className="font-medium text-white">
                {formatDate(visit.date)}
                <span className="ml-2 text-sm font-normal text-slate-400">
                  {formatMiles(visit.mileage)}
                </span>
              </h3>
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <Badge>{PROVIDER_LABEL[visit.provider]}</Badge>
                <span>{formatUsd(visitTotal(visit.records))}</span>
              </div>
            </header>
            <ul className="divide-y divide-line">
              {visit.records.map((record) => (
                <li key={record.id}>
                  <button
                    type="button"
                    onClick={() => onEdit(record)}
                    className="flex w-full items-start justify-between gap-4 px-4 py-3 text-left hover:bg-surface/60 focus-visible:bg-surface/60 focus-visible:outline-none"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm text-slate-200">
                        {SERVICE_TYPES[record.type]}
                      </span>
                      {record.notes && (
                        <span className="mt-0.5 block text-xs break-words text-slate-500">
                          {record.notes}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-sm text-slate-400">
                      {formatUsd(record.costUsd)}
                      <span className="sr-only">, edit</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </li>
      ))}
    </ol>
  );
}
