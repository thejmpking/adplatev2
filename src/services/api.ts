import type {
  Advertisement,
  Brand,
  DashboardStats,
  GlobalSettings,
  PlaybackLog,
  PlayerConfigPayload,
  Playlist,
  TickerMessage,
  UserProfile,
} from '../types/index.ts';

// Keep auth tokens strictly in JS memory (never in localStorage or sessionStorage)
let inMemoryAccessToken: string | null = null;
let inMemoryRefreshToken: string | null = null;
const sessionEvents = new EventTarget();

export function onSessionExpired(listener: () => void) {
  sessionEvents.addEventListener('expired', listener);
  return () => sessionEvents.removeEventListener('expired', listener);
}

export function setSessionTokens(accessToken: string, refreshToken: string) {
  inMemoryAccessToken = accessToken;
  inMemoryRefreshToken = refreshToken;
}

export function clearSessionTokens() {
  inMemoryAccessToken = null;
  inMemoryRefreshToken = null;
}

export function hasSessionToken(): boolean {
  return Boolean(inMemoryAccessToken);
}

async function tryRefreshSession(): Promise<boolean> {
  const refreshToken = inMemoryRefreshToken;
  if (!refreshToken) return false;
  try {
    const res = await fetch('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    const json = await res.json().catch(() => ({}));
    if (inMemoryRefreshToken !== refreshToken) return hasSessionToken();

    if (!res.ok || !json.success || !json.data?.accessToken) {
      if (res.status === 401) {
        clearSessionTokens();
        sessionEvents.dispatchEvent(new Event('expired'));
      }
      return false;
    }
    setSessionTokens(json.data.accessToken, json.data.refreshToken);
    return true;
  } catch {
    return false;
  }
}

async function resizeMediaForUpload(file: File): Promise<File | null> {
  if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) return null;

  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1920 / bitmap.width, 1080 / bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const compressed = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.88));
    if (!compressed || compressed.size >= file.size || compressed.size > 4 * 1024 * 1024) return null;

    return new File([compressed], file.name, { type: compressed.type });
  } finally {
    bitmap.close();
  }
}

async function apiRequest<T>(path: string, options: RequestInit = {}, retried = false): Promise<T> {
  if (!inMemoryAccessToken) {
    throw new Error('Authentication required');
  }

  const res = await fetch(`/api/v1${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${inMemoryAccessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (res.status === 401 && !retried && inMemoryRefreshToken) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return apiRequest<T>(path, options, true);
    }
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) {
    throw new Error(json.error || `Request failed (${res.status})`);
  }
  return json.data as T;
}

export interface AuthSessionResponse {
  accessToken: string;
  refreshToken: string;
  user: UserProfile;
}

export interface AuthStatusResponse {
  initialized: boolean;
  envConfigured: boolean;
}

export const authApi = {
  getStatus: async (): Promise<AuthStatusResponse> => {
    const res = await fetch('/api/v1/auth/status');
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to check authentication status');
    }
    return json.data as AuthStatusResponse;
  },

  setup: async (payload: {
    email: string;
    password: string;
    displayName: string;
  }): Promise<AuthSessionResponse> => {
    const res = await fetch('/api/v1/auth/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to create administrator account');
    }
    return json.data as AuthSessionResponse;
  },

  login: async (payload: { email: string; password: string }): Promise<AuthSessionResponse> => {
    const res = await fetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Invalid email ID or password');
    }
    return json.data as AuthSessionResponse;
  },
};

export const adminApi = {
  // Auth
  getMe: () => apiRequest<UserProfile>('/auth/me'),
  updateProfile: (displayName: string) =>
    apiRequest<UserProfile>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({ displayName }),
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<void>('/auth/password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  logoutLog: () => apiRequest<void>('/auth/logout', { method: 'POST' }),

  // Dashboard & Logs
  getDashboardStats: () => apiRequest<DashboardStats>('/dashboard/stats'),
  getLogs: (eventType = 'all', limit = 100) =>
    apiRequest<PlaybackLog[]>(`/logs?eventType=${encodeURIComponent(eventType)}&limit=${limit}`),

  // Brands
  getBrands: () => apiRequest<Brand[]>('/brands'),
  createBrand: (payload: {
    name: string;
    logoUrl: string;
    description?: string;
    status?: 'active' | 'inactive';
  }) => apiRequest<Brand>('/brands', { method: 'POST', body: JSON.stringify(payload) }),
  updateBrand: (
    id: number,
    payload: {
      name: string;
      logoUrl: string;
      description?: string;
      status?: 'active' | 'inactive';
    }
  ) => apiRequest<Brand>(`/brands/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteBrand: (id: number) => apiRequest<{ id: number }>(`/brands/${id}`, { method: 'DELETE' }),

  // Advertisements
  getAds: () => apiRequest<Advertisement[]>('/advertisements'),
  getAd: (id: number) => apiRequest<Advertisement>(`/advertisements/${id}`),
  createAd: (payload: Record<string, unknown>) =>
    apiRequest<Advertisement>('/advertisements', { method: 'POST', body: JSON.stringify(payload) }),
  updateAd: (id: number, payload: Record<string, unknown>) =>
    apiRequest<Advertisement>(`/advertisements/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteAd: (id: number) =>
    apiRequest<{ id: number }>(`/advertisements/${id}`, { method: 'DELETE' }),
  publishAd: (id: number) =>
    apiRequest<Advertisement>(`/advertisements/${id}/publish`, { method: 'POST' }),
  unpublishAd: (id: number) =>
    apiRequest<Advertisement>(`/advertisements/${id}/unpublish`, { method: 'POST' }),
  duplicateAd: (id: number) =>
    apiRequest<Advertisement>(`/advertisements/${id}/duplicate`, { method: 'POST' }),

  // Playlist
  getPlaylist: () => apiRequest<Playlist>('/playlist'),
  getActivePlaylist: () => apiRequest<Playlist>('/playlist/active'),
  updatePlaylist: (payload: {
    name?: string;
    items: Array<{
      advertisementId: number;
      isEnabled: boolean;
      durationOverride?: number | null;
    }>;
  }) => apiRequest<Playlist>('/playlist', { method: 'PUT', body: JSON.stringify(payload) }),
  publishPlaylist: () => apiRequest<Playlist>('/playlist/publish', { method: 'POST' }),

  // Global Settings & Ticker
  getSettings: () => apiRequest<GlobalSettings>('/settings'),
  updateSettings: (payload: Omit<GlobalSettings, 'id' | 'updatedAt'>) =>
    apiRequest<GlobalSettings>('/settings', { method: 'PUT', body: JSON.stringify(payload) }),
  getTickerMessages: () => apiRequest<TickerMessage[]>('/ticker'),
  createTickerMessage: (payload: { text: string; isEnabled?: boolean; sortOrder?: number }) =>
    apiRequest<TickerMessage>('/ticker', { method: 'POST', body: JSON.stringify(payload) }),
  updateTickerMessage: (
    id: number,
    payload: { text?: string; isEnabled?: boolean; sortOrder?: number }
  ) => apiRequest<TickerMessage>(`/ticker/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteTickerMessage: (id: number) =>
    apiRequest<{ id: number }>(`/ticker/${id}`, { method: 'DELETE' }),

  // Media Upload (Sharp WebP / SVG Sanitization)
  uploadMedia: async (file: File): Promise<{ url: string; mimeType: string; size: number }> => {
    if (!inMemoryAccessToken) throw new Error('Authentication required');
    const upload = async (image: File) => {
      const body = new FormData();
      body.append('file', image);

      const send = () => fetch('/api/v1/media/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${inMemoryAccessToken}` },
        body,
      });

      const result = await send();
      if (result.status === 401 && inMemoryRefreshToken && await tryRefreshSession()) {
        return send();
      }
      return result;
    };

    let res = await upload(file);
    if (res.status === 413 && file.size <= 8 * 1024 * 1024) {
      const resized = await resizeMediaForUpload(file).catch(() => null);
      if (resized) res = await upload(resized);
    }

    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      const fallback = res.status === 413 ? 'The image is too large. Try a smaller file.' : 'Media upload failed';
      throw new Error(json.error || fallback);
    }
    return json.data;
  },
};

export const playerApi = {
  createSession: async (): Promise<string> => {
    const res = await fetch('/api/v1/player/session', { method: 'POST' });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to initialize player session');
    }
    return json.data.playerToken as string;
  },

  getConfig: async (playerToken: string): Promise<PlayerConfigPayload> => {
    const res = await fetch('/api/v1/player/config', {
      headers: { 'x-player-token': playerToken },
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to fetch player config');
    }
    return json.data;
  },

  getPlaylist: async (playerToken: string): Promise<Playlist> => {
    const res = await fetch('/api/v1/player/playlist', {
      headers: { 'x-player-token': playerToken },
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to fetch player playlist');
    }
    return json.data;
  },

  checkUpdates: async (
    playerToken: string,
    revision: number
  ): Promise<{ hasUpdate: boolean; latestRevision: number }> => {
    const res = await fetch(`/api/v1/player/updates?revision=${revision}`, {
      headers: { 'x-player-token': playerToken },
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Update check failed');
    }
    return json.data;
  },

  sendHeartbeat: async (
    playerToken: string,
    payload: {
      status: 'online' | 'idle' | 'offline';
      currentAdvertisementId: number | null;
      currentPlaylistRevision: number;
      resolution: string;
    }
  ) => {
    const res = await fetch('/api/v1/player/heartbeat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-player-token': playerToken,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Heartbeat failed');
  },

  sendPlaybackLog: async (
    playerToken: string,
    payload: {
      advertisementId?: number | null;
      advertisementName: string;
      eventType: 'play_start' | 'play_complete' | 'sync' | 'error';
      details?: string;
      durationPlayed?: number | null;
    }
  ) => {
    const res = await fetch('/api/v1/player/playback-log', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-player-token': playerToken,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Playback log failed');
  },
};
