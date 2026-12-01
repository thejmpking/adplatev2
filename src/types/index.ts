export type TemplateType = 'classic' | 'modern' | 'banner';
export type AnimationPreset =
  | 'smooth_fade'
  | 'slide_reveal'
  | 'zoom_focus'
  | 'premium_motion'
  | 'minimal_motion';
export type AdStatus = 'draft' | 'published' | 'archived';
export type ImagePosition = 'left' | 'right' | 'center';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: string;
  avatarUrl: string | null;
  createdAt: string;
}

export interface Brand {
  id: number;
  name: string;
  logoUrl: string;
  description: string;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
}

export interface AdvertisementFeature {
  id?: number;
  advertisementId?: number;
  text: string;
  icon: string;
  sortOrder: number;
}

export interface AdvertisementColor {
  id?: number;
  advertisementId?: number;
  colorName: string;
  hexValue: string;
  colorImageUrl?: string | null;
  sortOrder: number;
}

export interface Advertisement {
  id: number;
  internalName: string;
  productName: string;
  brandId: number;
  brand?: Brand;
  productImageUrl: string;
  additionalImages: string[];
  imagePosition: ImagePosition;
  imageScale: number;
  backgroundColor: string;
  accentColor: string;
  template: TemplateType;
  animationPreset: AnimationPreset;
  durationSeconds: number;
  status: AdStatus;
  currency: string;
  regularPrice: number | null;
  offerPrice: number | null;
  discountLabel: string | null;
  features: AdvertisementFeature[];
  colors: AdvertisementColor[];
  createdAt: string;
  updatedAt: string;
}

export interface PlaylistItem {
  id: number;
  playlistId: number;
  advertisementId: number;
  sortOrder: number;
  isEnabled: boolean;
  durationOverride: number | null;
  advertisement: Advertisement;
}

export interface Playlist {
  id: number;
  name: string;
  isActive: boolean;
  revision: number;
  publishedAt: string | null;
  updatedAt: string;
  items: PlaylistItem[];
}

export interface GlobalSettings {
  id: number;
  companyName: string;
  companyLogoUrl: string;
  logoWidth: number;
  logoVisible: boolean;
  logoPosition: 'top-right' | 'top-left';
  tickerEnabled: boolean;
  tickerDirection: 'left' | 'right';
  tickerSpeed: number;
  tickerBgColor: string;
  tickerTextColor: string;
  tickerFontSize: number;
  tickerSeparator: string;
  idleTitle: string;
  idleSubtitle: string;
  updatedAt: string;
}

export interface TickerMessage {
  id: number;
  text: string;
  isEnabled: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlayerStatus {
  id: number;
  playerKey: string;
  status: 'online' | 'idle' | 'offline';
  currentAdvertisementId: number | null;
  currentPlaylistRevision: number;
  resolution: string;
  lastSyncAt: string;
  lastHeartbeatAt: string;
}

export interface PlaybackLog {
  id: number;
  advertisementId: number | null;
  advertisementName: string;
  eventType: 'play_start' | 'play_complete' | 'sync' | 'error' | 'publish' | 'admin_action';
  details: string;
  durationPlayed: number | null;
  createdAt: string;
}

export interface DashboardStats {
  totalAds: number;
  publishedAds: number;
  draftAds: number;
  totalBrands: number;
  playerStatus: PlayerStatus | null;
  activePlaylist: Omit<Playlist, 'items'> | null;
  currentlyPlayingAd: {
    id: number;
    internalName: string;
    productName: string;
    template: TemplateType;
    durationSeconds: number;
    productImageUrl: string;
  } | null;
  recentLogs: PlaybackLog[];
}

export interface PlayerConfigPayload {
  settings: GlobalSettings;
  tickerMessages: TickerMessage[];
  revision: number;
  publishedAt: string | null;
}
