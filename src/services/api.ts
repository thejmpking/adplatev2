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

// The access token stays in memory. The server keeps the refresh token in an HttpOnly cookie.
let inMemoryAccessToken: string | null = null;
let sessionVersion = 0;
let pendingRefresh: Promise<AuthSessionResponse | null> | null = null;
const sessionEvents = new EventTarget();
const cookieSessionHeaders = { 'X-Adplate-Session': 'cookie' };

export function onSessionExpired(listener: () => void) {
  sessionEvents.addEventListener('expired', listener);
  return () => sessionEvents.removeEventListener('expired', listener);
}

export function setSessionToken(accessToken: string) {
  inMemoryAccessToken = accessToken;
  sessionVersion += 1;
}

export function clearSessionToken() {
  inMemoryAccessToken = null;
  sessionVersion += 1;
}

export function hasSessionToken(): boolean {
  return Boolean(inMemoryAccessToken);
}

async function refreshSession(version: number): Promise<AuthSessionResponse | null> {
  const res = await fetch('/api/v1/auth/refresh', {
    method: 'POST',
    headers: cookieSessionHeaders,
  });
  const json = await res.json().catch(() => ({}));
  if (version !== sessionVersion) return null;

  if (res.status === 401) {
    if (hasSessionToken()) {
      clearSessionToken();
      sessionEvents.dispatchEvent(new Event('expired'));
    }
    return null;
  }
  if (!res.ok || !json.success || !json.data?.accessToken) {
    throw new Error(json.error || 'Unable to restore your session');
  }

  const session = json.data as AuthSessionResponse;
  setSessionToken(session.accessToken);
  return session;
}

export function restoreSession(): Promise<AuthSessionResponse | null> {
  pendingRefresh ??= refreshSession(sessionVersion).finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
}

async function tryRefreshSession(requestToken: string): Promise<boolean> {
  // Another request may already have refreshed the access token.
  if (inMemoryAccessToken !== requestToken) return hasSessionToken();
  return Boolean(await restoreSession().catch(() => null));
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
  const requestToken = inMemoryAccessToken;
  if (!requestToken) {
    throw new Error('Authentication required');
  }

  const res = await fetch(`/api/v1${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${requestToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (res.status === 401 && !retried) {
    const refreshed = await tryRefreshSession(requestToken);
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
      headers: { ...cookieSessionHeaders, 'Content-Type': 'application/json' },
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
      headers: { ...cookieSessionHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Invalid email ID or password');
    }
    return json.data as AuthSessionResponse;
  },
  logout: async () => {
    const headers = new Headers(cookieSessionHeaders);
    if (inMemoryAccessToken) headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
    const res = await fetch('/api/v1/auth/logout', { method: 'POST', headers });
    // The server clears the cookie even if the access token has expired.
    if (!res.ok && res.status !== 401) throw new Error('Unable to sign out. Try again.');
    clearSessionToken();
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

      const requestToken = inMemoryAccessToken;
      if (!requestToken) throw new Error('Authentication required');

      const send = (token: string) => fetch('/api/v1/media/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body,
      });

      const result = await send(requestToken);
      if (result.status === 401 && await tryRefreshSession(requestToken) && inMemoryAccessToken) {
        return send(inMemoryAccessToken);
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
