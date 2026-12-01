import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  displayName: text('display_name').notNull().default('Admin'),
  role: text('role').notNull().default('admin'),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const brands = pgTable(
  'brands',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    logoUrl: text('logo_url').notNull(),
    description: text('description').default(''),
    status: text('status').notNull().default('active'),
    deletedAt: timestamp('deleted_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('brands_status_idx').on(table.status)]
);

export const advertisements = pgTable(
  'advertisements',
  {
    id: serial('id').primaryKey(),
    internalName: text('internal_name').notNull(),
    productName: text('product_name').notNull(),
    brandId: integer('brand_id')
      .references(() => brands.id, { onDelete: 'restrict' })
      .notNull(),
    productImageUrl: text('product_image_url').notNull(),
    additionalImages: jsonb('additional_images').$type<string[]>().default([]).notNull(),
    imagePosition: text('image_position').notNull().default('left'),
    imageScale: integer('image_scale').notNull().default(100),
    backgroundColor: text('background_color').notNull().default('#F8FAFC'),
    accentColor: text('accent_color').notNull().default('#0F766E'),
    template: text('template').notNull().default('classic'),
    animationPreset: text('animation_preset').notNull().default('premium_motion'),
    durationSeconds: integer('duration_seconds').notNull().default(12),
    status: text('status').notNull().default('draft'),
    currency: text('currency').notNull().default('AED'),
    regularPrice: doublePrecision('regular_price'),
    offerPrice: doublePrecision('offer_price'),
    discountLabel: text('discount_label'),
    deletedAt: timestamp('deleted_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('ads_brand_idx').on(table.brandId),
    index('ads_status_idx').on(table.status),
  ]
);

export const advertisementFeatures = pgTable(
  'advertisement_features',
  {
    id: serial('id').primaryKey(),
    advertisementId: integer('advertisement_id')
      .references(() => advertisements.id, { onDelete: 'cascade' })
      .notNull(),
    text: text('text').notNull(),
    icon: text('icon').default('check'),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => [index('ad_features_ad_idx').on(table.advertisementId)]
);

export const advertisementColors = pgTable(
  'advertisement_colors',
  {
    id: serial('id').primaryKey(),
    advertisementId: integer('advertisement_id')
      .references(() => advertisements.id, { onDelete: 'cascade' })
      .notNull(),
    colorName: text('color_name').notNull(),
    hexValue: text('hex_value').notNull(),
    colorImageUrl: text('color_image_url'),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => [index('ad_colors_ad_idx').on(table.advertisementId)]
);

export const playlists = pgTable('playlists', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().default('Main Showroom Display'),
  isActive: boolean('is_active').notNull().default(true),
  revision: integer('revision').notNull().default(1),
  publishedAt: timestamp('published_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const playlistItems = pgTable(
  'playlist_items',
  {
    id: serial('id').primaryKey(),
    playlistId: integer('playlist_id')
      .references(() => playlists.id, { onDelete: 'cascade' })
      .notNull(),
    advertisementId: integer('advertisement_id')
      .references(() => advertisements.id, { onDelete: 'cascade' })
      .notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    isEnabled: boolean('is_enabled').notNull().default(true),
    durationOverride: integer('duration_override'),
  },
  (table) => [
    index('playlist_items_playlist_idx').on(table.playlistId),
    index('playlist_items_ad_idx').on(table.advertisementId),
  ]
);

export const globalSettings = pgTable('global_settings', {
  id: serial('id').primaryKey(),
  companyName: text('company_name').notNull().default('BinaCart'),
  companyLogoUrl: text('company_logo_url').notNull(),
  logoWidth: integer('logo_width').notNull().default(140),
  logoVisible: boolean('logo_visible').notNull().default(true),
  logoPosition: text('logo_position').notNull().default('top-right'),
  tickerEnabled: boolean('ticker_enabled').notNull().default(true),
  tickerDirection: text('ticker_direction').notNull().default('left'),
  tickerSpeed: integer('ticker_speed').notNull().default(65),
  tickerBgColor: text('ticker_bg_color').notNull().default('#0F172A'),
  tickerTextColor: text('ticker_text_color').notNull().default('#F8FAFC'),
  tickerFontSize: integer('ticker_font_size').notNull().default(20),
  tickerSeparator: text('ticker_separator').notNull().default(' | '),
  idleTitle: text('idle_title').notNull().default('Welcome to BinaCart Flagship'),
  idleSubtitle: text('idle_subtitle').notNull().default('Curated Retail Offers & Live Promotions'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const tickerMessages = pgTable('ticker_messages', {
  id: serial('id').primaryKey(),
  text: text('text').notNull(),
  isEnabled: boolean('is_enabled').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const playerStatus = pgTable('player_status', {
  id: serial('id').primaryKey(),
  playerKey: text('player_key').notNull().unique().default('primary-tv-screen'),
  status: text('status').notNull().default('idle'),
  currentAdvertisementId: integer('current_advertisement_id'),
  currentPlaylistRevision: integer('current_playlist_revision').notNull().default(1),
  resolution: text('resolution').default('1920x1080'),
  lastSyncAt: timestamp('last_sync_at').defaultNow().notNull(),
  lastHeartbeatAt: timestamp('last_heartbeat_at').defaultNow().notNull(),
});

export const playbackLogs = pgTable(
  'playback_logs',
  {
    id: serial('id').primaryKey(),
    advertisementId: integer('advertisement_id'),
    advertisementName: text('advertisement_name').notNull(),
    eventType: text('event_type').notNull(),
    details: text('details').default(''),
    durationPlayed: integer('duration_played'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('playback_logs_created_idx').on(table.createdAt)]
);

// Relations
export const brandsRelations = relations(brands, ({ many }) => ({
  advertisements: many(advertisements),
}));

export const advertisementsRelations = relations(advertisements, ({ one, many }) => ({
  brand: one(brands, {
    fields: [advertisements.brandId],
    references: [brands.id],
  }),
  features: many(advertisementFeatures),
  colors: many(advertisementColors),
  playlistItems: many(playlistItems),
}));

export const advertisementFeaturesRelations = relations(advertisementFeatures, ({ one }) => ({
  advertisement: one(advertisements, {
    fields: [advertisementFeatures.advertisementId],
    references: [advertisements.id],
  }),
}));

export const advertisementColorsRelations = relations(advertisementColors, ({ one }) => ({
  advertisement: one(advertisements, {
    fields: [advertisementColors.advertisementId],
    references: [advertisements.id],
  }),
}));

export const playlistsRelations = relations(playlists, ({ many }) => ({
  items: many(playlistItems),
}));

export const playlistItemsRelations = relations(playlistItems, ({ one }) => ({
  playlist: one(playlists, {
    fields: [playlistItems.playlistId],
    references: [playlists.id],
  }),
  advertisement: one(advertisements, {
    fields: [playlistItems.advertisementId],
    references: [advertisements.id],
  }),
}));
