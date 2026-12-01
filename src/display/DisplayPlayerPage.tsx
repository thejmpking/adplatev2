import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { AdStage } from '../components/tv/AdStage.tsx';
import { GlobalTicker } from '../components/tv/GlobalTicker.tsx';
import { IdleScreen } from '../components/tv/IdleScreen.tsx';
import { TVViewportScaler } from '../components/tv/TVViewportScaler.tsx';
import { playerApi } from '../services/api.ts';
import type { PlayerConfigPayload, Playlist } from '../types/index.ts';
import {
  collectMediaUrls,
  drainOfflineLogs,
  loadCachedPlayerSnapshot,
  precacheMediaAssets,
  queueOfflineLog,
  saveCachedPlayerSnapshot,
} from '../utils/offlineCache.ts';

const DEFAULT_FALLBACK_SETTINGS: PlayerConfigPayload = {
  settings: {
    id: 1,
    companyName: 'BinaCart',
    companyLogoUrl: '/src/assets/images/company_logo_binacart_1796106150698.jpg',
    logoWidth: 112,
    logoVisible: true,
    logoPosition: 'top-right',
    tickerEnabled: true,
    tickerDirection: 'left',
    tickerSpeed: 65,
    tickerBgColor: '#0F172A',
    tickerTextColor: '#F8FAFC',
    tickerFontSize: 20,
    tickerSeparator: ' | ',
    idleTitle: 'BinaCart Flagship Showroom',
    idleSubtitle: 'Curated Retail Editions & In-Store Exclusives',
    updatedAt: new Date().toISOString(),
  },
  tickerMessages: [],
  revision: 0,
  publishedAt: null,
};

export function DisplayPlayerPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [token, setToken] = useState<string>('');
  const [config, setConfig] = useState<PlayerConfigPayload>(DEFAULT_FALLBACK_SETTINGS);
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [playCount, setPlayCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  const pendingUpdateRef = useRef<{ config: PlayerConfigPayload; playlist: Playlist } | null>(null);
  const tokenRef = useRef('');
  const revisionRef = useRef(0);
  const currentAdStartRef = useRef<number>(Date.now());

  tokenRef.current = token;

  const activeItems = useMemo(() => {
    if (!playlist?.items) return [];
    return playlist.items.filter(
      (item) => item.isEnabled && item.advertisement && item.advertisement.status === 'published'
    );
  }, [playlist]);

  const currentItem = activeItems.length > 0 ? activeItems[currentIdx % activeItems.length] : null;
  const nextItem =
    activeItems.length > 1 ? activeItems[(currentIdx + 1) % activeItems.length] : null;

  const flushLogs = useCallback(async (activeToken: string) => {
    if (!activeToken || !navigator.onLine) return;
    const queued = await drainOfflineLogs();
    for (const log of queued) {
      try {
        await playerApi.sendPlaybackLog(activeToken, log);
      } catch {
        await queueOfflineLog(log);
        break;
      }
    }
  }, []);

  const logEvent = useCallback(
    async (entry: {
      advertisementId?: number | null;
      advertisementName: string;
      eventType: 'play_start' | 'play_complete' | 'sync' | 'error';
      details?: string;
      durationPlayed?: number | null;
    }) => {
      const activeToken = tokenRef.current;
      if (!activeToken || !navigator.onLine) {
        await queueOfflineLog(entry);
        return;
      }
      try {
        await playerApi.sendPlaybackLog(activeToken, entry);
      } catch {
        await queueOfflineLog(entry);
      }
    },
    []
  );

  // Initial hydrate from IndexedDB + live sync
  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      const cached = await loadCachedPlayerSnapshot();
      if (cached && mounted) {
        setToken(cached.playerToken);
        setConfig(cached.config);
        setPlaylist(cached.playlist);
        revisionRef.current = cached.revision;
      }

      try {
        const freshToken = await playerApi.createSession();
        const [freshConfig, freshPlaylist] = await Promise.all([
          playerApi.getConfig(freshToken),
          playerApi.getPlaylist(freshToken),
        ]);
        if (!mounted) return;

        setToken(freshToken);
        setConfig(freshConfig);
        setPlaylist(freshPlaylist);
        revisionRef.current = freshPlaylist.revision;

        const urls = collectMediaUrls(freshConfig, freshPlaylist);
        void precacheMediaAssets(urls);

        await saveCachedPlayerSnapshot({
          config: freshConfig,
          playlist: freshPlaylist,
          playerToken: freshToken,
          revision: freshPlaylist.revision,
          cachedAt: new Date().toISOString(),
        });

        await flushLogs(freshToken);
        await playerApi.sendHeartbeat(freshToken, {
          status: freshPlaylist.items.length > 0 ? 'online' : 'idle',
          currentAdvertisementId: freshPlaylist.items[0]?.advertisementId ?? null,
          currentPlaylistRevision: freshPlaylist.revision,
          resolution: `${window.screen.width}x${window.screen.height}`,
        });
      } catch {
        // Offline or network transient: continue seamlessly with cached IndexedDB snapshot
      }
    }

    void bootstrap();
    return () => {
      mounted = false;
    };
  }, [flushLogs]);

  // Preload next advertisement assets
  useEffect(() => {
    if (!nextItem) return;
    const urls = [
      nextItem.advertisement.productImageUrl,
      nextItem.advertisement.brand?.logoUrl,
      ...(nextItem.advertisement.colors || []).map((c) => c.colorImageUrl),
    ].filter(Boolean) as string[];

    urls.forEach((url) => {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.src = url;
    });
  }, [nextItem]);

  // Log play_start whenever currentItem changes
  useEffect(() => {
    if (!currentItem) return;
    currentAdStartRef.current = Date.now();
    void logEvent({
      advertisementId: currentItem.advertisement.id,
      advertisementName: currentItem.advertisement.internalName,
      eventType: 'play_start',
      details: `Playing "${currentItem.advertisement.productName}" (${currentItem.advertisement.template})`,
    });
  }, [currentItem?.advertisement.id, playCount, logEvent]);

  // Minimal polling for revision updates (15s) & heartbeat (30s)
  useEffect(() => {
    const syncTimer = window.setInterval(async () => {
      if (!navigator.onLine) return;
      let activeToken = tokenRef.current;
      try {
        if (!activeToken) {
          activeToken = await playerApi.createSession();
          setToken(activeToken);
        }
        const status = await playerApi.checkUpdates(activeToken, revisionRef.current);
        if (status.hasUpdate) {
          const [freshConfig, freshPlaylist] = await Promise.all([
            playerApi.getConfig(activeToken),
            playerApi.getPlaylist(activeToken),
          ]);
          const urls = collectMediaUrls(freshConfig, freshPlaylist);
          await precacheMediaAssets(urls);

          pendingUpdateRef.current = { config: freshConfig, playlist: freshPlaylist };
          revisionRef.current = freshPlaylist.revision;

          await saveCachedPlayerSnapshot({
            config: freshConfig,
            playlist: freshPlaylist,
            playerToken: activeToken,
            revision: freshPlaylist.revision,
            cachedAt: new Date().toISOString(),
          });

          // If currently on idle screen, apply immediately
          if (activeItems.length === 0) {
            setConfig(freshConfig);
            setPlaylist(freshPlaylist);
            pendingUpdateRef.current = null;
            setCurrentIdx(0);
          }
        }
        await flushLogs(activeToken);
      } catch {
        // Keep playing cached playlist silently
      }
    }, 15000);

    const heartbeatTimer = window.setInterval(async () => {
      const activeToken = tokenRef.current;
      if (!activeToken || !navigator.onLine) return;
      try {
        await playerApi.sendHeartbeat(activeToken, {
          status: currentItem ? 'online' : 'idle',
          currentAdvertisementId: currentItem?.advertisement.id ?? null,
          currentPlaylistRevision: revisionRef.current,
          resolution: `${window.screen.width}x${window.screen.height}`,
        });
      } catch {
        // ignore transient network failure
      }
    }, 30000);

    const handleOnline = () => {
      if (tokenRef.current) {
        void flushLogs(tokenRef.current);
      }
    };
    window.addEventListener('online', handleOnline);

    return () => {
      window.clearInterval(syncTimer);
      window.clearInterval(heartbeatTimer);
      window.removeEventListener('online', handleOnline);
    };
  }, [activeItems.length, currentItem, flushLogs]);

  const handleAdComplete = useCallback(() => {
    if (currentItem) {
      const elapsed = Math.max(1, Math.round((Date.now() - currentAdStartRef.current) / 1000));
      void logEvent({
        advertisementId: currentItem.advertisement.id,
        advertisementName: currentItem.advertisement.internalName,
        eventType: 'play_complete',
        durationPlayed: elapsed,
        details: `Completed ${elapsed}s playback`,
      });
    }

    if (pendingUpdateRef.current) {
      const { config: nextConfig, playlist: nextPlaylist } = pendingUpdateRef.current;
      pendingUpdateRef.current = null;
      setConfig(nextConfig);
      setPlaylist(nextPlaylist);
      setCurrentIdx(0);
      setPlayCount((c) => c + 1);
      return;
    }

    setCurrentIdx((idx) => (activeItems.length > 0 ? (idx + 1) % activeItems.length : 0));
    setPlayCount((c) => c + 1);
  }, [activeItems.length, currentItem, logEvent]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await rootRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be restricted in embedded previews
    }
  };

  const handlePointerMove = () => {
    setShowControls(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => setShowControls(false), 2600);
  };

  return (
    <div
      ref={rootRef}
      onMouseMove={handlePointerMove}
      onClick={handlePointerMove}
      className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none"
    >
      <TVViewportScaler className="max-w-full max-h-full">
        <div className="w-full h-full flex flex-col bg-slate-950">
          <div className="flex-1 min-h-0 overflow-hidden relative">
            {currentItem ? (
              <AdStage
                key={`${currentItem.advertisement.id}-${playCount}`}
                ad={currentItem.advertisement}
                settings={config.settings}
                durationOverride={currentItem.durationOverride}
                onComplete={handleAdComplete}
              />
            ) : (
              <IdleScreen settings={config.settings} />
            )}
          </div>

          {/* Independent Global Promotional Ticker */}
          <GlobalTicker settings={config.settings} messages={config.tickerMessages} />
        </div>
      </TVViewportScaler>

      {/* Auto-hiding Fullscreen affordance */}
      <button
        type="button"
        onClick={toggleFullscreen}
        aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
        className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900/80 text-white text-xs font-medium border border-white/15 backdrop-blur-sm transition-opacity duration-200 hover:bg-slate-800 ${
          showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen TV'}</span>
      </button>
    </div>
  );
}
