import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Play,
  Plus,
  Rocket,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { adminApi } from '../../services/api.ts';
import { SafeImage } from '../../components/SafeImage.tsx';
import { AdStage } from '../../components/tv/AdStage.tsx';
import { GlobalTicker } from '../../components/tv/GlobalTicker.tsx';
import { IdleScreen } from '../../components/tv/IdleScreen.tsx';
import { TVViewportScaler } from '../../components/tv/TVViewportScaler.tsx';
import type { Advertisement } from '../../types/index.ts';
import { formatDateTime } from '../../utils/adHelpers.ts';

interface DraftPlaylistItem {
  key: string;
  advertisementId: number;
  isEnabled: boolean;
  durationOverride: number | null;
  advertisement: Advertisement;
}

export function PlaylistPage() {
  const queryClient = useQueryClient();
  const [playlistName, setPlaylistName] = useState('Showroom Main Screen Loop');
  const [items, setItems] = useState<DraftPlaylistItem[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const { data: playlist, isLoading: loadingPlaylist } = useQuery({
    queryKey: ['playlist'],
    queryFn: adminApi.getPlaylist,
  });

  const { data: allAds = [] } = useQuery({
    queryKey: ['advertisements'],
    queryFn: adminApi.getAds,
  });

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: adminApi.getSettings,
  });

  const { data: tickerMessages = [] } = useQuery({
    queryKey: ['ticker'],
    queryFn: adminApi.getTickerMessages,
  });

  useEffect(() => {
    if (playlist) {
      setPlaylistName(playlist.name);
      setItems(
        playlist.items.map((item, idx) => ({
          key: `${item.id}-${item.advertisementId}-${idx}`,
          advertisementId: item.advertisementId,
          isEnabled: item.isEnabled,
          durationOverride: item.durationOverride,
          advertisement: item.advertisement,
        }))
      );
    }
  }, [playlist]);

  const saveMutation = useMutation({
    mutationFn: () =>
      adminApi.updatePlaylist({
        name: playlistName,
        items: items.map((item) => ({
          advertisementId: item.advertisementId,
          isEnabled: item.isEnabled,
          durationOverride: item.durationOverride,
        })),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['playlist'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setStatusMessage('Playlist sequence saved.');
    },
  });

  const publishMutation = useMutation({
    mutationFn: async () => {
      await adminApi.updatePlaylist({
        name: playlistName,
        items: items.map((item) => ({
          advertisementId: item.advertisementId,
          isEnabled: item.isEnabled,
          durationOverride: item.durationOverride,
        })),
      });
      return adminApi.publishPlaylist();
    },
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['playlist'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setStatusMessage(`Published revision #${updated.revision} to TV player.`);
    },
  });

  const addAd = (ad: Advertisement) => {
    setItems((prev) => [
      ...prev,
      {
        key: `new-${ad.id}-${Date.now()}`,
        advertisementId: ad.id,
        isEnabled: true,
        durationOverride: null,
        advertisement: ad,
      },
    ]);
  };

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy;
    });
  };

  const totalLoopDuration = useMemo(() => {
    return items.reduce((acc, item) => {
      if (!item.isEnabled || item.advertisement.status !== 'published') return acc;
      return acc + (item.durationOverride ?? item.advertisement.durationSeconds);
    }, 0);
  }, [items]);

  const enabledPlayableItems = useMemo(
    () => items.filter((i) => i.isEnabled && i.advertisement.status === 'published'),
    [items]
  );

  if (loadingPlaylist) {
    return <div className="h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
            Active Playlist
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Order advertisements for continuous TV playback, toggle slots, and publish revisions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setPreviewIdx(0);
              setPreviewOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Preview Loop</span>
          </button>
          <button
            type="button"
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saveMutation.isPending ? 'Saving...' : 'Save Order'}</span>
          </button>
          <button
            type="button"
            disabled={publishMutation.isPending}
            onClick={() => publishMutation.mutate()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Rocket className="w-3.5 h-3.5" />
            <span>{publishMutation.isPending ? 'Publishing...' : 'Publish Playlist'}</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
          <span>{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage(null)} className="font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {/* Summary Metadata Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 flex-1 min-w-[240px]">
          <label className="text-xs font-medium text-slate-500 whitespace-nowrap">
            Playlist Name
          </label>
          <input
            type="text"
            value={playlistName}
            onChange={(e) => setPlaylistName(e.target.value)}
            className="px-3 py-1.5 text-sm font-semibold text-slate-900 border border-slate-200 rounded-lg max-w-xs w-full"
          />
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 font-mono tabular-nums">
          <span>Rev #{playlist?.revision ?? 1}</span>
          <span className="text-slate-300">·</span>
          <span>{enabledPlayableItems.length} live slots</span>
          <span className="text-slate-300">·</span>
          <span>{totalLoopDuration}s total loop</span>
          <span className="text-slate-300">·</span>
          <span>Published {formatDateTime(playlist?.publishedAt)}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Drag-and-Drop Sequence */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display font-semibold text-sm text-slate-900">
              Playback Sequence (drag rows to reorder)
            </h2>
            <span className="text-xs text-slate-500">
              Only published &amp; enabled slots air on TV
            </span>
          </div>

          {items.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Your playlist is empty. Add advertisements from the catalog on the right.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {items.map((item, idx) => {
                const isPublished = item.advertisement.status === 'published';
                return (
                  <div
                    key={item.key}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null && dragIndex !== idx) {
                        moveItem(dragIndex, idx);
                      }
                      setDragIndex(null);
                    }}
                    className={`px-4 py-3 flex items-center gap-3.5 bg-white hover:bg-slate-50/80 transition-colors ${
                      !item.isEnabled ? 'opacity-60' : ''
                    }`}
                  >
                    <span className="cursor-grab text-slate-400 hover:text-slate-600">
                      <GripVertical className="w-4 h-4" />
                    </span>

                    <span className="w-6 text-xs font-mono tabular-nums text-slate-400 text-center">
                      {String(idx + 1).padStart(2, '0')}
                    </span>

                    <SafeImage
                      src={item.advertisement.productImageUrl}
                      alt={item.advertisement.productName}
                      className="w-14 h-10 rounded-md object-cover border border-slate-200 shrink-0"
                    />

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {item.advertisement.internalName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {item.advertisement.productName} · {item.advertisement.template} ·{' '}
                        <span className={isPublished ? 'text-emerald-700' : 'text-amber-600'}>
                          {item.advertisement.status}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="text-[11px] text-slate-500">Sec:</label>
                      <input
                        type="number"
                        min={4}
                        max={120}
                        placeholder={String(item.advertisement.durationSeconds)}
                        value={item.durationOverride ?? ''}
                        onChange={(e) => {
                          const val = e.target.value ? Number(e.target.value) : null;
                          setItems((prev) =>
                            prev.map((row, rIdx) =>
                              rIdx === idx ? { ...row, durationOverride: val } : row
                            )
                          );
                        }}
                        className="w-16 px-2 py-1 text-xs font-mono tabular-nums border border-slate-200 rounded-md"
                      />
                    </div>

                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.isEnabled}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, rIdx) =>
                              rIdx === idx ? { ...row, isEnabled: e.target.checked } : row
                            )
                          )
                        }
                        className="accent-teal-700 rounded"
                      />
                      <span>On</span>
                    </label>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, idx - 1)}
                        className="p-1.5 rounded border border-slate-200 text-slate-500 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => moveItem(idx, idx + 1)}
                        className="p-1.5 rounded border border-slate-200 text-slate-500 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setItems((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                        }
                        className="p-1.5 rounded border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Available Advertisements Catalog */}
        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="font-display font-semibold text-sm text-slate-900">
              Advertisement Library
            </h2>
          </div>

          <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
            {allAds.map((ad) => (
              <div key={ad.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <SafeImage
                    src={ad.productImageUrl}
                    alt={ad.productName}
                    className="w-11 h-9 rounded object-cover border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {ad.internalName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {ad.durationSeconds}s · {ad.status}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => addAd(ad)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Live Playlist Loop Preview Modal */}
      {previewOpen && settings && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-6">
          <div className="w-full max-w-5xl bg-white rounded-2xl overflow-hidden border border-slate-200">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="text-sm font-display font-semibold text-slate-900">
                Playlist Loop Preview ({enabledPlayableItems.length} active slots)
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-slate-950 p-4">
              <TVViewportScaler>
                <div className="w-full h-full flex flex-col">
                  <div className="flex-1 min-h-0">
                    {enabledPlayableItems.length > 0 ? (
                      <AdStage
                        key={`${enabledPlayableItems[previewIdx % enabledPlayableItems.length].key}-${previewIdx}`}
                        ad={enabledPlayableItems[previewIdx % enabledPlayableItems.length].advertisement}
                        settings={settings}
                        durationOverride={
                          enabledPlayableItems[previewIdx % enabledPlayableItems.length].durationOverride
                        }
                        onComplete={() =>
                          setPreviewIdx((i) => (i + 1) % enabledPlayableItems.length)
                        }
                      />
                    ) : (
                      <IdleScreen settings={settings} />
                    )}
                  </div>
                  <GlobalTicker settings={settings} messages={tickerMessages} />
                </div>
              </TVViewportScaler>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
