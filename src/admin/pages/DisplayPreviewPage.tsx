import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ExternalLink, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { adminApi } from '../../services/api.ts';
import { AdStage } from '../../components/tv/AdStage.tsx';
import { GlobalTicker } from '../../components/tv/GlobalTicker.tsx';
import { IdleScreen } from '../../components/tv/IdleScreen.tsx';
import { TVViewportScaler } from '../../components/tv/TVViewportScaler.tsx';

export function DisplayPreviewPage() {
  const [resolution, setResolution] = useState<'1280x720' | '1920x1080' | '3840x2160'>('1920x1080');
  const [paused, setPaused] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [cycle, setCycle] = useState(0);

  const { data: playlist, isLoading } = useQuery({
    queryKey: ['active-playlist'],
    queryFn: adminApi.getActivePlaylist,
  });

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: adminApi.getSettings,
  });

  const { data: tickerMessages = [] } = useQuery({
    queryKey: ['ticker'],
    queryFn: adminApi.getTickerMessages,
  });

  const items = useMemo(() => playlist?.items ?? [], [playlist]);
  const currentItem = items.length > 0 ? items[currentIdx % items.length] : null;

  if (isLoading || !settings) {
    return <div className="h-[520px] bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
            Display Preview
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Simulate exact 16:9 TV broadcast playback across HD, Full HD, and 4K scaling ratios.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['1280x720', '1920x1080', '3840x2160'] as const).map((res) => (
              <button
                key={res}
                type="button"
                onClick={() => setResolution(res)}
                className={`px-3 py-1.5 text-xs font-mono rounded-md transition-colors cursor-pointer ${
                  resolution === res
                    ? 'bg-white text-slate-900 shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {res}
              </button>
            ))}
          </div>

          <Link
            to="/display"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
          >
            <span>Launch Fullscreen TV</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Studio Monitor */}
      <div className="bg-slate-950 rounded-2xl p-5 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between text-xs text-slate-300">
          <div className="font-mono tabular-nums">
            {currentItem
              ? `Slot ${(currentIdx % items.length) + 1}/${items.length} · ${
                  currentItem.advertisement.internalName
                } · ${currentItem.durationOverride ?? currentItem.advertisement.durationSeconds}s`
              : 'Idle Screen · No active published ads'}
            {' · '}
            Target: {resolution}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={items.length <= 1}
              onClick={() => {
                setCurrentIdx((i) => (i - 1 + items.length) % items.length);
                setCycle((c) => c + 1);
              }}
              className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
              aria-label="Previous slide"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-teal-700 hover:bg-teal-600 text-white font-medium cursor-pointer"
            >
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{paused ? 'Resume' : 'Pause'}</span>
            </button>
            <button
              type="button"
              disabled={items.length <= 1}
              onClick={() => {
                setCurrentIdx((i) => (i + 1) % items.length);
                setCycle((c) => c + 1);
              }}
              className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
              aria-label="Next slide"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="rounded-xl overflow-hidden border border-white/10">
          <TVViewportScaler>
            <div className="w-full h-full flex flex-col bg-slate-950">
              <div className="flex-1 min-h-0">
                {currentItem ? (
                  <AdStage
                    key={`${currentItem.advertisement.id}-${cycle}`}
                    ad={currentItem.advertisement}
                    settings={settings}
                    durationOverride={currentItem.durationOverride}
                    paused={paused}
                    onComplete={() => {
                      setCurrentIdx((i) => (i + 1) % items.length);
                      setCycle((c) => c + 1);
                    }}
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
  );
}
