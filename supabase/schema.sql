-- TV Ad Manager — Supabase PostgreSQL Schema
-- Run this in Supabase Dashboard -> SQL Editor (or use `npm run db:push` with SUPABASE_DB_URL).

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  display_name TEXT NOT NULL DEFAULT 'Admin',
  role TEXT NOT NULL DEFAULT 'admin',
  avatar_url TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS brands (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  logo_url TEXT NOT NULL,
  description TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  deleted_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS brands_status_idx ON brands (status);

CREATE TABLE IF NOT EXISTS advertisements (
  id SERIAL PRIMARY KEY,
  internal_name TEXT NOT NULL,
  product_name TEXT NOT NULL,
  brand_id INTEGER NOT NULL REFERENCES brands(id) ON DELETE RESTRICT,
  product_image_url TEXT NOT NULL,
  additional_images JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_position TEXT NOT NULL DEFAULT 'left',
  image_scale INTEGER NOT NULL DEFAULT 100,
  background_color TEXT NOT NULL DEFAULT '#F8FAFC',
  accent_color TEXT NOT NULL DEFAULT '#0F766E',
  template TEXT NOT NULL DEFAULT 'classic',
  animation_preset TEXT NOT NULL DEFAULT 'premium_motion',
  duration_seconds INTEGER NOT NULL DEFAULT 12,
  status TEXT NOT NULL DEFAULT 'draft',
  currency TEXT NOT NULL DEFAULT 'AED',
  regular_price DOUBLE PRECISION,
  offer_price DOUBLE PRECISION,
  discount_label TEXT,
  deleted_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ads_brand_idx ON advertisements (brand_id);
CREATE INDEX IF NOT EXISTS ads_status_idx ON advertisements (status);

CREATE TABLE IF NOT EXISTS advertisement_features (
  id SERIAL PRIMARY KEY,
  advertisement_id INTEGER NOT NULL REFERENCES advertisements(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  icon TEXT DEFAULT 'check',
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ad_features_ad_idx ON advertisement_features (advertisement_id);

CREATE TABLE IF NOT EXISTS advertisement_colors (
  id SERIAL PRIMARY KEY,
  advertisement_id INTEGER NOT NULL REFERENCES advertisements(id) ON DELETE CASCADE,
  color_name TEXT NOT NULL,
  hex_value TEXT NOT NULL,
  color_image_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ad_colors_ad_idx ON advertisement_colors (advertisement_id);

CREATE TABLE IF NOT EXISTS playlists (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL DEFAULT 'Main Showroom Display',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  revision INTEGER NOT NULL DEFAULT 1,
  published_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS playlist_items (
  id SERIAL PRIMARY KEY,
  playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  advertisement_id INTEGER NOT NULL REFERENCES advertisements(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  duration_override INTEGER
);
CREATE INDEX IF NOT EXISTS playlist_items_playlist_idx ON playlist_items (playlist_id);
CREATE INDEX IF NOT EXISTS playlist_items_ad_idx ON playlist_items (advertisement_id);

CREATE TABLE IF NOT EXISTS global_settings (
  id SERIAL PRIMARY KEY,
  company_name TEXT NOT NULL DEFAULT 'BinaCart',
  company_logo_url TEXT NOT NULL,
  logo_width INTEGER NOT NULL DEFAULT 140,
  logo_visible BOOLEAN NOT NULL DEFAULT TRUE,
  logo_position TEXT NOT NULL DEFAULT 'top-right',
  ticker_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ticker_direction TEXT NOT NULL DEFAULT 'left',
  ticker_speed INTEGER NOT NULL DEFAULT 65,
  ticker_bg_color TEXT NOT NULL DEFAULT '#0F172A',
  ticker_text_color TEXT NOT NULL DEFAULT '#F8FAFC',
  ticker_font_size INTEGER NOT NULL DEFAULT 20,
  ticker_separator TEXT NOT NULL DEFAULT ' | ',
  idle_title TEXT NOT NULL DEFAULT 'Welcome to BinaCart Flagship',
  idle_subtitle TEXT NOT NULL DEFAULT 'Curated Retail Offers & Live Promotions',
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ticker_messages (
  id SERIAL PRIMARY KEY,
  text TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS player_status (
  id SERIAL PRIMARY KEY,
  player_key TEXT NOT NULL UNIQUE DEFAULT 'primary-tv-screen',
  status TEXT NOT NULL DEFAULT 'idle',
  current_advertisement_id INTEGER,
  current_playlist_revision INTEGER NOT NULL DEFAULT 1,
  resolution TEXT DEFAULT '1920x1080',
  last_sync_at TIMESTAMP NOT NULL DEFAULT NOW(),
  last_heartbeat_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS playback_logs (
  id SERIAL PRIMARY KEY,
  advertisement_id INTEGER,
  advertisement_name TEXT NOT NULL,
  event_type TEXT NOT NULL,
  details TEXT DEFAULT '',
  duration_played INTEGER,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS playback_logs_created_idx ON playback_logs (created_at);
