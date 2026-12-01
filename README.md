# TV Ad Manager

Full-stack digital signage and television advertisement management system with an Admin Console, Advertisement Designer (Classic & Modern templates), GSAP Animation Engine, Global Company Logo & Promotional Ticker, Playlist Scheduler, and Offline-Capable 16:9 Fullscreen TV Display Player (`/display`).

## Architecture

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4, React Router, TanStack Query, React Hook Form, Zod, GSAP, Lucide React.
- **Backend**: Node.js, Express.js, TypeScript, Drizzle ORM, Cloud SQL (PostgreSQL), Firebase Admin Auth, Multer, Sharp (WebP optimization), SVG Sanitization, Helmet, CORS, Rate Limiting.
- **Offline TV Playback**: IndexedDB snapshot + pending log queue (`tv_ad_manager_offline_v1`) and Cache API (`tv-ad-media-v1`) with revision-based background synchronization.

## REST API (`/api/v1`)

### Authentication & Profile
- `GET /api/v1/auth/me` — Verify Firebase ID token and return admin profile
- `PUT /api/v1/auth/profile` — Update admin display name
- `POST /api/v1/auth/logout` — Record sign-out audit event

### Brands
- `GET /api/v1/brands` — List active/inactive brands
- `POST /api/v1/brands` — Create brand
- `GET /api/v1/brands/:id` — Get brand details
- `PUT /api/v1/brands/:id` — Update brand
- `DELETE /api/v1/brands/:id` — Archive brand (protected against active ad references)

### Advertisements
- `GET /api/v1/advertisements` — List advertisements with brand, features, and colors
- `POST /api/v1/advertisements` — Create advertisement (validates `offerPrice <= regularPrice`)
- `GET /api/v1/advertisements/:id` — Get full advertisement
- `PUT /api/v1/advertisements/:id` — Update advertisement and nested features/colors
- `DELETE /api/v1/advertisements/:id` — Soft delete advertisement
- `POST /api/v1/advertisements/:id/publish` — Publish advertisement
- `POST /api/v1/advertisements/:id/unpublish` — Revert advertisement to draft
- `POST /api/v1/advertisements/:id/duplicate` — Duplicate advertisement as draft

### Playlist
- `GET /api/v1/playlist` — Get active playlist and ordered items
- `PUT /api/v1/playlist` — Save item order, toggles, and duration overrides
- `POST /api/v1/playlist/publish` — Increment revision and publish to TV display
- `GET /api/v1/playlist/active` — Get only enabled & published items

### Global Settings, Ticker & Media
- `GET /api/v1/settings` / `PUT /api/v1/settings` — Company logo, idle screen, ticker styling
- `GET /api/v1/ticker` / `POST /api/v1/ticker` / `PUT /api/v1/ticker/:id` / `DELETE /api/v1/ticker/:id`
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
