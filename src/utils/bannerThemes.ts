export interface BannerColorTheme {
  id: string;
  name: string;
  backgroundColor: string;
  accentColor: string;
  suggestedTemplate: 'classic' | 'modern' | 'banner';
}

export const BANNER_COLOR_THEMES: BannerColorTheme[] = [
  {
    id: 'crimson-gold',
    name: 'Crimson & Gold Flash',
    backgroundColor: '#881337',
    accentColor: '#F59E0B',
    suggestedTemplate: 'banner',
  },
  {
    id: 'royal-cobalt',
    name: 'Cobalt & Tangerine',
    backgroundColor: '#1E3A8A',
    accentColor: '#F97316',
    suggestedTemplate: 'banner',
  },
  {
    id: 'emerald-amber',
    name: 'Emerald & Brass',
    backgroundColor: '#064E3B',
    accentColor: '#FBBF24',
    suggestedTemplate: 'banner',
  },
  {
    id: 'violet-coral',
    name: 'Indigo & Coral Studio',
    backgroundColor: '#312E81',
    accentColor: '#FB7185',
    suggestedTemplate: 'banner',
  },
  {
    id: 'sunset-terracotta',
    name: 'Sunset Coral',
    backgroundColor: '#7C2D12',
    accentColor: '#FB923C',
    suggestedTemplate: 'modern',
  },
  {
    id: 'teal-citrus',
    name: 'Teal & Citrus Lime',
    backgroundColor: '#134E4A',
    accentColor: '#A3E635',
    suggestedTemplate: 'banner',
  },
  {
    id: 'warm-ivory',
    name: 'Warm Travertine',
    backgroundColor: '#F8F7F4',
    accentColor: '#0F766E',
    suggestedTemplate: 'classic',
  },
  {
    id: 'obsidian-emerald',
    name: 'Obsidian Emerald',
    backgroundColor: '#0F172A',
    accentColor: '#10B981',
    suggestedTemplate: 'modern',
  },
];
