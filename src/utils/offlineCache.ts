import type { PlayerConfigPayload, Playlist } from '../types/index.ts';

const DB_NAME = 'tv_ad_manager_offline_v1';
const DB_VERSION = 1;
const STATE_STORE = 'player_state';
const LOGS_STORE = 'pending_logs';
const MEDIA_CACHE_NAME = 'tv-ad-media-v1';

export interface CachedPlayerSnapshot {
  config: PlayerConfigPayload;
  playlist: Playlist;
  playerToken: string;
  revision: number;
  cachedAt: string;
}

export interface QueuedPlaybackLog {
  id?: number;
  advertisementId?: number | null;
  advertisementName: string;
  eventType: 'play_start' | 'play_complete' | 'sync' | 'error';
  details?: string;
  durationPlayed?: number | null;
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STATE_STORE)) {
        db.createObjectStore(STATE_STORE);
      }
      if (!db.objectStoreNames.contains(LOGS_STORE)) {
        db.createObjectStore(LOGS_STORE, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveCachedPlayerSnapshot(snapshot: CachedPlayerSnapshot): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STATE_STORE, 'readwrite');
      tx.objectStore(STATE_STORE).put(snapshot, 'latest');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('IndexedDB snapshot write failed:', err);
  }
}

export async function loadCachedPlayerSnapshot(): Promise<CachedPlayerSnapshot | null> {
  try {
    const db = await openOfflineDb();
    return await new Promise<CachedPlayerSnapshot | null>((resolve, reject) => {
      const tx = db.transaction(STATE_STORE, 'readonly');
      const req = tx.objectStore(STATE_STORE).get('latest');
      req.onsuccess = () => resolve((req.result as CachedPlayerSnapshot) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function queueOfflineLog(entry: QueuedPlaybackLog): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(LOGS_STORE, 'readwrite');
      tx.objectStore(LOGS_STORE).add(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function drainOfflineLogs(): Promise<QueuedPlaybackLog[]> {
  try {
    const db = await openOfflineDb();
    const items = await new Promise<QueuedPlaybackLog[]>((resolve, reject) => {
      const tx = db.transaction(LOGS_STORE, 'readonly');
      const req = tx.objectStore(LOGS_STORE).getAll();
      req.onsuccess = () => resolve((req.result as QueuedPlaybackLog[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    if (items.length > 0) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(LOGS_STORE, 'readwrite');
        tx.objectStore(LOGS_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
    return items;
  } catch {
    return [];
  }
}

export function collectMediaUrls(config: PlayerConfigPayload, playlist: Playlist): string[] {
  const urls = new Set<string>();
  if (config.settings.companyLogoUrl) {
    urls.add(config.settings.companyLogoUrl);
  }
  urls.add('/src/assets/images/tv_idle_backdrop_1796106151342.jpg');

  for (const item of playlist.items) {
    const ad = item.advertisement;
    if (ad.productImageUrl) urls.add(ad.productImageUrl);
    if (ad.brand?.logoUrl) urls.add(ad.brand.logoUrl);
    for (const extra of ad.additionalImages || []) {
      if (extra) urls.add(extra);
    }
    for (const color of ad.colors || []) {
      if (color.colorImageUrl) urls.add(color.colorImageUrl);
    }
  }
  return Array.from(urls);
}

export async function precacheMediaAssets(urls: string[]): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(MEDIA_CACHE_NAME);
    await Promise.allSettled(
      urls.map(async (url) => {
        const existing = await cache.match(url);
        if (!existing) {
          const resp = await fetch(url, { cache: 'reload' });
          if (resp.ok) {
            await cache.put(url, resp);
          }
        }
      })
    );
  } catch (err) {
    console.warn('Cache API precache skipped:', err);
  }
}

export async function resolveCachedMediaUrl(url: string): Promise<string> {
  if (!url || typeof caches === 'undefined') return url;
  try {
    const cache = await caches.open(MEDIA_CACHE_NAME);
    const matched = await cache.match(url);
    if (matched) {
      const blob = await matched.blob();
      return URL.createObjectURL(blob);
    }
  } catch {
    // fallback to original url
  }
  return url;
}
