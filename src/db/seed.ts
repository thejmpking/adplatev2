import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import { count } from 'drizzle-orm';
import { db } from './index.ts';
import {
  advertisementColors,
  advertisementFeatures,
  advertisements,
  brands,
  globalSettings,
  playbackLogs,
  playerStatus,
  playlistItems,
  playlists,
  tickerMessages,
} from './schema.ts';

export async function ensureDatabaseSeeded(): Promise<void> {
  const [{ value: settingsCount }] = await db.select({ value: count() }).from(globalSettings);
  if (settingsCount === 0) {
    await db.insert(globalSettings).values({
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
      idleTitle: 'Welcome to BinaCart Flagship',
      idleSubtitle: 'Curated Retail Offers & Live Promotions',
    });
  }

  const [{ value: tickerCount }] = await db.select({ value: count() }).from(tickerMessages);
  if (tickerCount === 0) {
    await db.insert(tickerMessages).values([
      { text: 'FLAGSHIP EXCLUSIVE: Extra 15% off Audio & Espresso Collections Today', isEnabled: true, sortOrder: 0 },
      { text: 'Complimentary Same-Day Delivery Across Dubai & Abu Dhabi', isEnabled: true, sortOrder: 1 },
      { text: '2-Year Official UAE Warranty on All Featured Electronics', isEnabled: true, sortOrder: 2 },
      { text: 'Visit Concierge Desk B for Live Product Demonstrations', isEnabled: true, sortOrder: 3 },
    ]);
  }

  const [{ value: brandsCount }] = await db.select({ value: count() }).from(brands);
  if (brandsCount > 0) {
    return;
  }

  const insertedBrands = await db
    .insert(brands)
    .values([
      {
        name: 'Barista Lab',
        logoUrl: '/assets/brands/barista-lab.svg',
        description: 'Precision espresso & specialty coffee appliances.',
        status: 'active',
      },
      {
        name: 'Aethereal Audio',
        logoUrl: '/assets/brands/aethereal.svg',
        description: 'Reference acoustic headphones & studio monitors.',
        status: 'active',
      },
      {
        name: 'Chronos',
        logoUrl: '/assets/brands/chronos.svg',
        description: 'Titanium smart wearables & endurance athletic gear.',
        status: 'active',
      },
      {
        name: 'Lumina Pro',
        logoUrl: '/assets/brands/lumina-pro.svg',
        description: 'Cinema cameras & calibrated 4K OLED displays.',
        status: 'active',
      },
    ])
    .returning();

  const [barista, aethereal, chronos, lumina] = insertedBrands;

  const seedAds = [
    {
      internalName: 'Barista Linea Micra Launch',
      productName: 'Barista Linea Micra Espresso',
      brandId: barista.id,
      productImageUrl: '/src/assets/images/product_espresso_machine_1796106148997.jpg',
      imagePosition: 'left',
      imageScale: 100,
      backgroundColor: '#F8F7F4',
      accentColor: '#0F766E',
      template: 'classic',
      animationPreset: 'premium_motion',
      durationSeconds: 12,
      status: 'published',
      currency: 'AED',
      regularPrice: 14999,
      offerPrice: 11999,
      discountLabel: 'LAUNCH OFFER',
      features: [
        { text: 'Dual Stainless Steel Boilers', icon: 'flame', sortOrder: 0 },
        { text: 'PID Temperature Precision Control', icon: 'cpu', sortOrder: 1 },
        { text: 'Commercial Rotary Pump', icon: 'zap', sortOrder: 2 },
        { text: '2-Year Official UAE Warranty', icon: 'shield', sortOrder: 3 },
      ],
      colors: [
        { colorName: 'Brushed Steel', hexValue: '#94A3B8', sortOrder: 0 },
        { colorName: 'Matte Obsidian', hexValue: '#18181B', sortOrder: 1 },
      ],
      includeInPlaylist: true,
    },
    {
      internalName: 'Aethereal Titan ANC Promo',
      productName: 'Aethereal Titan ANC Headphones',
      brandId: aethereal.id,
      productImageUrl: '/src/assets/images/product_wireless_headphones_1796106149132.jpg',
      imagePosition: 'right',
      imageScale: 100,
      backgroundColor: '#0F172A',
      accentColor: '#10B981',
      template: 'modern',
      animationPreset: 'slide_reveal',
      durationSeconds: 12,
      status: 'published',
      currency: 'AED',
      regularPrice: 2299,
      offerPrice: 1799,
      discountLabel: 'SAVE 500 AED',
      features: [
        { text: 'Adaptive Spatial Noise Canceling', icon: 'volume', sortOrder: 0 },
        { text: '50-Hour Continuous Battery Life', icon: 'battery', sortOrder: 1 },
        { text: 'Lossless USB-C & aptX Audio', icon: 'sparkles', sortOrder: 2 },
        { text: 'Memory Foam Lambskin Cushions', icon: 'award', sortOrder: 3 },
      ],
      colors: [
        { colorName: 'Midnight Slate', hexValue: '#1E293B', sortOrder: 0 },
        { colorName: 'Warm Silver', hexValue: '#CBD5E1', sortOrder: 1 },
      ],
      includeInPlaylist: true,
    },
    {
      internalName: 'Chronos Titanium Field Edition',
      productName: 'Chronos Titanium Pro Watch',
      brandId: chronos.id,
      productImageUrl: '/src/assets/images/product_smart_watch_1796106148562.jpg',
      imagePosition: 'left',
      imageScale: 100,
      backgroundColor: '#F8F7F4',
      accentColor: '#0F766E',
      template: 'classic',
      animationPreset: 'zoom_focus',
      durationSeconds: 12,
      status: 'published',
      currency: 'AED',
      regularPrice: 3499,
      offerPrice: 2899,
      discountLabel: 'LIMITED DROP',
      features: [
        { text: 'Grade 5 Aerospace Titanium Case', icon: 'shield', sortOrder: 0 },
        { text: 'Sapphire Crystal 3000-Nit Display', icon: 'sparkles', sortOrder: 1 },
        { text: 'Dual-Frequency Precision GPS', icon: 'check', sortOrder: 2 },
        { text: '72-Hour Expedition Battery', icon: 'battery', sortOrder: 3 },
      ],
      colors: [
        { colorName: 'Natural Titanium', hexValue: '#A1A1AA', sortOrder: 0 },
        { colorName: 'Alpine Orange', hexValue: '#EA580C', sortOrder: 1 },
      ],
      includeInPlaylist: true,
    },
    {
      internalName: 'Aethereal Crimson Flash Banner',
      productName: 'Aethereal Studio Reference Earbuds',
      brandId: aethereal.id,
      productImageUrl: '/src/assets/images/banner_crimson_audio_1796107668059.jpg',
      imagePosition: 'left',
      imageScale: 100,
      backgroundColor: '#881337',
      accentColor: '#F59E0B',
      template: 'banner',
      animationPreset: 'premium_motion',
      durationSeconds: 12,
      status: 'published',
      currency: 'AED',
      regularPrice: 1299,
      offerPrice: 899,
      discountLabel: 'FLASH SALE',
      features: [
        { text: '48dB Hybrid Active Noise Canceling', icon: 'volume', sortOrder: 0 },
        { text: '36-Hour Wireless Charging Case', icon: 'battery', sortOrder: 1 },
        { text: 'Lossless Spatial Audio Drivers', icon: 'sparkles', sortOrder: 2 },
        { text: 'IPX5 Sweat & Water Resistance', icon: 'shield', sortOrder: 3 },
      ],
      colors: [
        { colorName: 'Ruby Crimson', hexValue: '#9F1239', sortOrder: 0 },
        { colorName: 'Amber Gold', hexValue: '#F59E0B', sortOrder: 1 },
        { colorName: 'Obsidian Black', hexValue: '#18181B', sortOrder: 2 },
      ],
      includeInPlaylist: true,
    },
    {
      internalName: 'Chronos Velocity Runner Banner',
      productName: 'Velocity Carbon Knit Pro Trainer',
      brandId: chronos.id,
      productImageUrl: '/src/assets/images/banner_cobalt_sneaker_1796107668291.jpg',
      imagePosition: 'right',
      imageScale: 100,
      backgroundColor: '#1E3A8A',
      accentColor: '#F97316',
      template: 'banner',
      animationPreset: 'slide_reveal',
      durationSeconds: 12,
      status: 'published',
      currency: 'AED',
      regularPrice: 950,
      offerPrice: 699,
      discountLabel: 'NEW DROP',
      features: [
        { text: 'Full-Length Carbon Propulsion Plate', icon: 'zap', sortOrder: 0 },
        { text: 'Breathable Aero-Weave Upper', icon: 'wind', sortOrder: 1 },
        { text: 'Dual-Density Nitrogen Midsole', icon: 'award', sortOrder: 2 },
        { text: 'Same-Day UAE Store Pickup', icon: 'truck', sortOrder: 3 },
      ],
      colors: [
        { colorName: 'Electric Cobalt', hexValue: '#2563EB', sortOrder: 0 },
        { colorName: 'Solar Tangerine', hexValue: '#F97316', sortOrder: 1 },
      ],
      includeInPlaylist: true,
    },
    {
      internalName: 'Emerald Botanical Elixir Banner',
      productName: 'Botanical Reserve Luxury Serum',
      brandId: barista.id,
      productImageUrl: '/src/assets/images/banner_emerald_skincare_1796107668404.jpg',
      imagePosition: 'left',
      imageScale: 100,
      backgroundColor: '#064E3B',
      accentColor: '#FBBF24',
      template: 'banner',
      animationPreset: 'zoom_focus',
      durationSeconds: 12,
      status: 'published',
      currency: 'AED',
      regularPrice: 640,
      offerPrice: 480,
      discountLabel: 'VIP EXCLUSIVE',
      features: [
        { text: 'Cold-Pressed Botanical Active Complex', icon: 'sparkles', sortOrder: 0 },
        { text: '24-Hour Deep Hydration Lock', icon: 'shield', sortOrder: 1 },
        { text: 'Dermatologist Tested Formula', icon: 'check', sortOrder: 2 },
        { text: 'Refillable UV-Protected Glass', icon: 'award', sortOrder: 3 },
      ],
      colors: [
        { colorName: 'Forest Emerald', hexValue: '#065F46', sortOrder: 0 },
        { colorName: 'Brushed Brass', hexValue: '#D97706', sortOrder: 1 },
      ],
      includeInPlaylist: true,
    },
    {
      internalName: 'Lumina Indigo Cinema Banner',
      productName: 'Lumina FX8 Mirrorless Cinema Kit',
      brandId: lumina.id,
      productImageUrl: '/src/assets/images/banner_violet_camera_1796107667820.jpg',
      imagePosition: 'right',
      imageScale: 100,
      backgroundColor: '#312E81',
      accentColor: '#FB7185',
      template: 'banner',
      animationPreset: 'premium_motion',
      durationSeconds: 14,
      status: 'published',
      currency: 'AED',
      regularPrice: 11499,
      offerPrice: 9499,
      discountLabel: 'CREATOR BUNDLE',
      features: [
        { text: '8K 60fps Full-Frame RAW Capture', icon: 'cpu', sortOrder: 0 },
        { text: '5-Axis In-Body Image Stabilization', icon: 'shield', sortOrder: 1 },
        { text: 'Dual CFexpress Type-B Slots', icon: 'zap', sortOrder: 2 },
        { text: '2-Year Pro Care Coverage', icon: 'award', sortOrder: 3 },
      ],
      colors: [
        { colorName: 'Studio Indigo', hexValue: '#3730A3', sortOrder: 0 },
        { colorName: 'Coral Accent', hexValue: '#FB7185', sortOrder: 1 },
      ],
      includeInPlaylist: true,
    },
    {
      internalName: 'Lumina 32 OLED Reference',
      productName: 'Lumina 32 4K OLED Reference Monitor',
      brandId: lumina.id,
      productImageUrl: '/src/assets/images/product_4k_oled_monitor_1796106150470.jpg',
      imagePosition: 'left',
      imageScale: 100,
      backgroundColor: '#0F172A',
      accentColor: '#0F766E',
      template: 'modern',
      animationPreset: 'smooth_fade',
      durationSeconds: 12,
      status: 'draft',
      currency: 'AED',
      regularPrice: 6999,
      offerPrice: 5999,
      discountLabel: 'PRO STUDIO',
      features: [
        { text: '240Hz QD-OLED True Black Panel', icon: 'sparkles', sortOrder: 0 },
        { text: '99% DCI-P3 Factory Calibration', icon: 'check', sortOrder: 1 },
      ],
      colors: [{ colorName: 'Anodized Aluminum', hexValue: '#64748B', sortOrder: 0 }],
      includeInPlaylist: false,
    },
  ];

  const [playlist] = await db
    .insert(playlists)
    .values({
      name: 'Showroom Main Screen Loop',
      isActive: true,
      revision: 1,
      publishedAt: new Date(),
    })
    .returning();

  let sortIdx = 0;
  for (const item of seedAds) {
    const { features, colors, includeInPlaylist, ...adData } = item;
    const [createdAd] = await db.insert(advertisements).values(adData).returning();

    if (features.length > 0) {
      await db.insert(advertisementFeatures).values(
        features.map((f) => ({
          advertisementId: createdAd.id,
          text: f.text,
          icon: f.icon,
          sortOrder: f.sortOrder,
        }))
      );
    }

    if (colors.length > 0) {
      await db.insert(advertisementColors).values(
        colors.map((c) => ({
          advertisementId: createdAd.id,
          colorName: c.colorName,
          hexValue: c.hexValue,
          sortOrder: c.sortOrder,
        }))
      );
    }

    if (includeInPlaylist) {
      await db.insert(playlistItems).values({
        playlistId: playlist.id,
        advertisementId: createdAd.id,
        sortOrder: sortIdx++,
        isEnabled: true,
      });
    }
  }

  const [{ value: playerCount }] = await db.select({ value: count() }).from(playerStatus);
  if (playerCount === 0) {
    await db.insert(playerStatus).values({
      playerKey: 'primary-tv-screen',
      status: 'idle',
      currentPlaylistRevision: playlist.revision,
      resolution: '1920x1080',
    });
  }

  await db.insert(playbackLogs).values({
    advertisementName: 'System',
    eventType: 'sync',
    details: 'Initialized default TV Ad Manager catalog and active playlist',
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  ensureDatabaseSeeded()
    .then(() => {
      console.log('Database seed check complete.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Database seed failed:', err);
      process.exit(1);
    });
}
