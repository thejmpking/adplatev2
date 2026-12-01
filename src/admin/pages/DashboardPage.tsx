import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, Play, RefreshCw } from 'lucide-react';
import { adminApi } from '../../services/api.ts';
import { SafeImage } from '../../components/SafeImage.tsx';
import { formatDateTime } from '../../utils/adHelpers.ts';

export function DashboardPage() {
  const { data: stats, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: adminApi.getDashboardStats,
    refetchInterval: 30000,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-6 text-sm text-red-700 flex items-center justify-between">
        <span>{error instanceof Error ? error.message : 'Unable to load dashboard metrics'}</span>
        <button
          type="button"
          onClick={() => void refetch()}
          className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-800 font-medium"
        >
          Retry
        </button>
      </div>
    );
  }

  const playerStateLabel =
    stats.playerStatus?.status === 'online'
      ? 'Online · Playing'
      : stats.playerStatus?.status === 'idle'
      ? 'Idle'
      : 'Offline';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
            Broadcast Overview
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Single-screen retail advertisement inventory, active loop status, and player sync.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            to="/display"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
          >
            <span>Open TV Player</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Total Advertisements</p>
          <p className="text-3xl font-display font-bold font-mono tabular-nums text-slate-900">
            {stats.totalAds}
          </p>
          <p className="text-xs text-slate-500">Catalog inventory</p>
        </div>

        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Published Advertisements</p>
          <p className="text-3xl font-display font-bold font-mono tabular-nums text-emerald-700">
            {stats.publishedAds}
          </p>
          <p className="text-xs text-slate-500">Ready for TV loop</p>
        </div>

        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Draft Advertisements</p>
          <p className="text-3xl font-display font-bold font-mono tabular-nums text-amber-600">
            {stats.draftAds}
          </p>
          <p className="text-xs text-slate-500">In designer review</p>
        </div>

        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Total Brands</p>
          <p className="text-3xl font-display font-bold font-mono tabular-nums text-slate-900">
            {stats.totalBrands}
          </p>
          <p className="text-xs text-slate-500">Registered suppliers</p>
        </div>
      </div>

      {/* Player Status & Currently Playing Ad */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-base text-slate-900">
                Currently Playing Advertisement
              </h2>
              <span className="text-xs font-medium text-slate-600">{playerStateLabel}</span>
            </div>

            {stats.currentlyPlayingAd ? (
              <div className="flex items-center gap-4 pt-2">
                <SafeImage
                  src={stats.currentlyPlayingAd.productImageUrl}
                  alt={stats.currentlyPlayingAd.productName}
                  className="w-24 h-20 rounded-lg object-cover border border-slate-200 shrink-0"
                />
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {stats.currentlyPlayingAd.productName}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {stats.currentlyPlayingAd.internalName}
                  </p>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    {stats.currentlyPlayingAd.template} · {stats.currentlyPlayingAd.durationSeconds}s
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-4 text-sm text-slate-500">
                No active playback reported yet. Launch <span className="font-medium text-slate-800">/display</span> on
                your TV screen or preview monitor to begin streaming.
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-4 grid grid-cols-2 gap-4 text-xs">
            <div>
              <p className="text-slate-500">Last Player Sync</p>
              <p className="font-mono tabular-nums text-slate-900 font-medium mt-0.5">
                {formatDateTime(stats.playerStatus?.lastSyncAt)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Playlist Revision</p>
              <p className="font-mono tabular-nums text-slate-900 font-medium mt-0.5">
                Rev #{stats.activePlaylist?.revision ?? 1} ·{' '}
                {stats.playerStatus?.resolution || '1920x1080'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <Link
              to="/playlist"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              <span>Manage Active Playlist</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <span className="text-slate-300">·</span>
            <Link
              to="/preview"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900"
            >
              <Play className="w-3 h-3" />
              <span>Display Preview</span>
            </Link>
          </div>
        </section>

        {/* Recent Activity */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display font-semibold text-base text-slate-900">
              Recent Playback &amp; Activity Logs
            </h2>
            <Link
              to="/logs"
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap"
            >
              View all logs
            </Link>
          </div>

          {stats.recentLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No playback or administrative activity recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                    <th className="py-2.5 px-4">Subject</th>
                    <th className="py-2.5 px-4">Event</th>
                    <th className="py-2.5 px-4">Details</th>
                    <th className="py-2.5 px-4 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {stats.recentLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4 font-medium text-slate-900 max-w-[180px] truncate">
                        {log.advertisementName}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                        {log.eventType.replace('_', ' ')}
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 max-w-[240px] truncate">
                        {log.details}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
