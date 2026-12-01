import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { adminApi } from '../../services/api.ts';
import { formatDateTime } from '../../utils/adHelpers.ts';

const EVENT_FILTERS = [
  { value: 'all', label: 'All Events' },
  { value: 'play_start', label: 'Play Start' },
  { value: 'play_complete', label: 'Play Complete' },
  { value: 'publish', label: 'Publish' },
  { value: 'admin_action', label: 'Admin Action' },
  { value: 'sync', label: 'Sync' },
  { value: 'error', label: 'Errors' },
] as const;

export function ActivityLogsPage() {
  const [eventType, setEventType] = useState<string>('all');

  const { data: logs = [], isLoading, refetch, isFetching } = useQuery({
    queryKey: ['activity-logs', eventType],
    queryFn: () => adminApi.getLogs(eventType, 120),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
            Activity Logs
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Audit trail for TV display playback cycles, playlist publishing, and console edits.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {EVENT_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setEventType(f.value)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              eventType === f.value
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading logs...</div>
        ) : logs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No log entries match this filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-5">Subject</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4">Details</th>
                  <th className="py-3 px-4 text-right">Duration</th>
                  <th className="py-3 px-5 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 font-medium text-slate-900">
                      {log.advertisementName}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {log.eventType.replace('_', ' ')}
                    </td>
                    <td className="py-3 px-4 text-slate-500">{log.details || '—'}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {log.durationPlayed !== null ? `${log.durationPlayed}s` : '—'}
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
