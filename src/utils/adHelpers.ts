import {
  Award,
  BatteryCharging,
  Check,
  Droplets,
  Flame,
  Gauge,
  Layers,
  Monitor,
  Music,
  Palette,
  ShieldCheck,
  Sparkles,
  Volume2,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export const FEATURE_ICON_MAP: Record<string, LucideIcon> = {
  check: Check,
  flame: Flame,
  gauge: Gauge,
  zap: Zap,
  shield: ShieldCheck,
  music: Music,
  volume: Volume2,
  battery: BatteryCharging,
  award: Award,
  sparkles: Sparkles,
  droplets: Droplets,
  monitor: Monitor,
  palette: Palette,
  layers: Layers,
};

export const FEATURE_ICON_OPTIONS = Object.keys(FEATURE_ICON_MAP);

export function getFeatureIcon(name?: string | null): LucideIcon {
  if (!name) return Check;
  return FEATURE_ICON_MAP[name] || Check;
}

export function isLightHex(hex: string): boolean {
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6) return true;
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  // Relative luminance heuristic
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.55;
}

export function formatPrice(amount: number | null | undefined, currency = 'AED'): string | null {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return null;
  const formatted = new Intl.NumberFormat('en-AE', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${currency} ${formatted}`;
}

export function calculateDiscountPercent(
  regularPrice: number | null | undefined,
  offerPrice: number | null | undefined
): number | null {
  if (
    regularPrice === null ||
    regularPrice === undefined ||
    offerPrice === null ||
    offerPrice === undefined ||
    regularPrice <= 0 ||
    offerPrice >= regularPrice
  ) {
    return null;
  }
  return Math.round(((regularPrice - offerPrice) / regularPrice) * 100);
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return 'Never';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
