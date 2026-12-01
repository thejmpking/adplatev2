# TV Ad Manager

Full-stack digital signage and television advertisement management system with an Admin Console, Advertisement Designer (Classic, Modern, and Colorful Banner templates), GSAP Animation Engine, Global Company Logo & Promotional Ticker, Playlist Scheduler, and Offline-Capable 16:9 Fullscreen TV Display Player (`/display`).

## Architecture

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4, React Router, TanStack Query, React Hook Form, Zod, GSAP, Lucide React.
- **Backend**: Node.js, Express.js, TypeScript, Drizzle ORM, Supabase PostgreSQL (`pg` with TLS), `scrypt` + HMAC Bearer authentication, Multer, Sharp (WebP optimization), SVG Sanitization, Helmet, CORS, Rate Limiting.
- **Offline TV Playback**: IndexedDB snapshot + pending log queue (`tv_ad_manager_offline_v1`) and Cache API (`tv-ad-media-v1`) with revision-based background synchronization.

## Supabase Database Setup

1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Copy your PostgreSQL connection string from **Project Settings -> Database -> Connection string** (Transaction Pooler port `6543` or Session/Direct URI).
3. Set `SUPABASE_DB_URL` (or `DATABASE_URL`) in your environment / AI Studio **Settings -> Secrets** (never commit `.env`).
4. Push the schema and seed initial data:
   ```bash
   npm run db:push   # Pushes src/db/schema.ts to Supabase PostgreSQL
   npm run db:seed   # Optional manual seed (also runs automatically on boot when empty)
   ```
   Alternatively, paste `supabase/schema.sql` directly into the **Supabase SQL Editor** and start the server (`ensureDatabaseSeeded()` seeds default settings, brands, banner ads, and playlist automatically).

## REST API (`/api/v1`)

### Authentication & Profile
- `GET /api/v1/auth/status` — Check whether first-run admin setup is required
- `POST /api/v1/auth/setup` — One-time initial admin account setup
- `POST /api/v1/auth/login` — Sign in with email and password
- `POST /api/v1/auth/refresh` — Refresh short-lived access token
- `GET /api/v1/auth/me` — Retrieve authenticated admin profile
- `PUT /api/v1/auth/profile` — Update admin display name
- `PUT /api/v1/auth/password` — Update admin password
- `POST /api/v1/auth/logout` — Record sign-out audit event

### Brands, Advertisements & Playlist
- `GET / POST / PUT / DELETE /api/v1/brands` — Partner brand catalog & auto-loaded logos
- `GET / POST / PUT / DELETE /api/v1/advertisements` — Ad designer CRUD (`classic`, `modern`, `banner`) + `/publish`, `/unpublish`, `/duplicate`
- `GET / PUT /api/v1/playlist`, `POST /api/v1/playlist/publish`, `GET /api/v1/playlist/active`

### Global Settings, Ticker & Media
- `GET /api/v1/settings` / `PUT /api/v1/settings` — Company logo, idle screen, ticker styling
- `GET / POST / PUT / DELETE /api/v1/ticker`
- `POST /api/v1/media/upload` — Upload image (Sharp WebP optimization or sanitized SVG)

### TV Display Player (`/display`)
- `POST /api/v1/player/session` — Issue scoped read/telemetry player HMAC token
- `GET /api/v1/player/config` — Retrieve settings, enabled ticker messages, and current revision
- `GET /api/v1/player/playlist` — Retrieve published active playlist
- `GET /api/v1/player/updates?revision=N` — Lightweight revision poll
- `POST /api/v1/player/heartbeat` — Report TV screen status, resolution, and current ad
- `POST /api/v1/player/playback-log` — Log `play_start`, `play_complete`, `sync`, and `error`

## Running & Deployment

```bash
npm run dev      # Start Express + Vite dev server on port 3000
npm run lint     # TypeScript type-check (tsc --noEmit)
npm run build    # Build production frontend bundle to dist/
npm run start    # Start production Express server on port 3000
```

### Deploying to Vercel

Vercel builds the Vite frontend and routes `/api/*` to the Express function in `api/index.ts`.

1. In the project's Production environment, use the Supabase integration's `POSTGRES_URL`, or set `SUPABASE_DB_URL` to the Supabase **Transaction pooler** connection string (port `6543`). The app uses the first nonempty value in this order: `SUPABASE_DB_URL`, `DATABASE_URL`, `POSTGRES_URL`. On Vercel, the direct URI for the existing tvads project is routed through its transaction pooler.
2. Set stable, independent secrets for `JWT_SECRET` and `PLAYER_TOKEN_SECRET` so tokens work across function instances. For a new public deployment, set `ADMIN_EMAIL` and `ADMIN_PASSCODE` before going live to disable public first-run admin registration.
3. Apply the app's schema using `supabase/schema.sql` in the Supabase SQL Editor, or run `npm run db:push` with your database connection configured locally. Run `npm run db:seed` locally if you want the initial demo catalog. The Vercel function does not seed on startup.
4. Deploy the updated project, then open `/api/v1/auth/status` on the deployment. A working database connection and schema return JSON with `success: true`. For a server error, look for `Failed to check auth status` in the Vercel runtime logs.

On Vercel, media uploads use the existing PostgreSQL connection. The app initializes its own adplate_media schema and stores optimized images there. Self-hosted instances store uploads in their local uploads directory. Vercel accepts files up to 4 MiB per upload. The browser attempts to shrink larger raster images within the 8 MiB application limit.
