# Our Little World — ANVIVV ♥

A private, two-person relationship and memory app built with React, TypeScript, Express, and MongoDB.

## Stack

- React 19, TypeScript, Vite, Tailwind CSS
- Node.js, Express 5, TypeScript
- MongoDB and Mongoose
- REST API under `/api/v1`

## Prerequisites

- Node.js 20 or later
- npm 10 or later
- MongoDB running locally on port `27017`, or a MongoDB Atlas connection string

A normal standalone local MongoDB server is supported. A replica set is **not** required for local development.

## Local setup

1. Create `server/.env` from `.env.example` and fill in the values.
2. For the simplest local database configuration, use a URI such as:

   ```env
   MONGODB_URI=mongodb://127.0.0.1:27017/our-little-world
   ```

3. Install dependencies from the project root:

   ```sh
   npm install
   ```

4. Start the frontend and backend together:

   ```sh
   npm run dev
   ```

   On Windows, you can also double-click `start-local.cmd`.

5. Open `http://localhost:5173`.

The API health endpoint is `http://localhost:5000/api/v1/health`.

## Authentication

Registration is restricted by `COUPLE_INVITE_CODE`. The first valid registration becomes the relationship owner and the second becomes the partner. A third registration is rejected. The relationship-slot reservation is performed with an atomic single-document MongoDB update, so this works on standalone MongoDB as well as MongoDB Atlas.

Passwords are bcrypt-hashed. Password hashes, the provisioning fingerprint, and authentication secrets are never returned by the API.

Useful authentication endpoints:

```text
POST /api/v1/auth/register
POST /api/v1/auth/login
POST /api/v1/auth/forgot-password
POST /api/v1/auth/reset-password
POST /api/v1/auth/logout
POST /api/v1/auth/logout-all
GET  /api/v1/auth/me
GET  /api/v1/auth/sessions
DELETE /api/v1/auth/sessions/:id
```

## Main API areas

```text
GET/POST/PUT/DELETE /api/v1/memories
GET/POST/PUT/DELETE /api/v1/journal
GET                  /api/v1/dashboard
GET                  /api/v1/universe
GET/POST/PUT/DELETE /api/v1/features/:type
GET/PUT              /api/v1/settings
POST                 /api/v1/settings/chat-lock
POST                 /api/v1/settings/chat-lock/verify
POST                 /api/v1/settings/partner-gift/reset
DELETE               /api/v1/settings/account
DELETE               /api/v1/settings/world
GET/POST             /api/v1/media/chat
POST                 /api/v1/media/memory
POST                 /api/v1/media/journal
POST                 /api/v1/media/profile
POST                 /api/v1/media/magic
GET/DELETE           /api/v1/media/:id
PATCH                 /api/v1/media/:id/visibility
```

Feature types currently include chat, surprises, important dates, bucket list items, songs, places, story entries, achievements, and the V2.2 Secret Room (`magic`) experience. Chat also exposes authenticated presence/typing endpoints under `/api/v1/features/chat/presence`.


## Motion system (V2.1+)

ANVIVV has three per-user motion levels: Calm, Alive, and Cinematic. The Cinematic mode adds route transitions, scroll choreography, theme-aware ambient particles, tactile button feedback, interactive depth, animated Story Universe rooms, cinematic Memory transitions, living Journal pages, and enhanced Surprise openings. `prefers-reduced-motion` is respected automatically.


## Secret Room (V2.2)

V2.2 adds the emotional layer of ANVIVV rather than another ordinary CRUD module:

- one-time partner opening cinematic with photos, custom lines, a song link, and an optional private voice message
- sealed **Open When…** letters; sealed payload content is not returned to the recipient until they open it
- date-locked **Future Us** time capsules
- a living **Why I Love You** constellation
- a seven-room hidden-heart scavenger hunt with a final reveal
- **Press when you need me ♥** random reassurance/memory button
- **Relationship Rewind** cinematic memory reel
- private **Our Wrapped** relationship patterns and stats
- occasional love-note whispers, theme-aware fly-bys, and Polaroid memory appearances
- owner-only Gift Readiness checklist for preparing the experience before the partner login

Secret Room media uses the same authenticated storage layer as the rest of ANVIVV and is stored under the `magic` media scope. In production, it uses the configured GridFS/Atlas storage driver.

## Useful commands

```sh
npm run dev        # run frontend and API together
npm run build      # create production builds
npm run typecheck  # validate TypeScript
```

## Environment variables

Never commit a real `.env`. Use `.env.example` as the documented template. In production, set secrets through the deployment provider's secret manager.

Server variables include:

- `NODE_ENV`
- `PORT`
- `CLIENT_ORIGIN`
- `MONGODB_URI`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `JWT_ISSUER`
- `JWT_AUDIENCE`
- `COUPLE_INVITE_CODE`
- `BCRYPT_SALT_ROUNDS`
- `MEDIA_STORAGE_DRIVER`
- `MEDIA_GRIDFS_BUCKET`

The Vite client uses `VITE_API_URL`.

## Security notes

- Every protected content query is scoped from the authenticated user's server-derived `coupleId`.
- Private journal/feature content is visible only to its creator.
- Chat Lock PINs are bcrypt-hashed.
- Access tokens are tied to server-side device sessions and are revoked/deleted on logout.
- Active devices can be reviewed/revoked, and logout-all/password reset invalidate every session.
- Sensitive API/media responses are marked `no-store`.
- Password-reset responses avoid account enumeration; development mode may expose a temporary reset token for local testing only. A production email delivery provider is not bundled, so configure one before relying on self-service email password recovery on the public deployment.
- Rotate all secrets before public deployment if they were ever pasted into chat, logs, screenshots, or source control.

## V1.2 milestone

V1.2 keeps the working standalone-local-MongoDB foundation and adds a deeper product/security pass.

### Memories

- Shared or **private-to-me** memories.
- Private memories are excluded from the partner's list, random memory, On This Day, counts, and dashboard summaries.
- Only the creator can edit/delete a memory.
- Both partners can react with ANVIVV reactions (`♥ 🥹 😂 ✨ 🔥 😭`).
- Both partners can comment; users can delete their own comments.
- Memory search now also covers associated songs.
- Private memories cannot be featured on the shared dashboard.

### Love Journal

- Cards + chronological **calendar view**.
- Journal streak indicator.
- Lightweight formatting toolbar for bold text, headings, bullets, quotes, and dividers.
- Safe formatted rendering without injecting user HTML.
- Shared/private journal privacy remains enforced server-side.

### Chat

- Replies and Chat Lock from V1.1 remain.
- Edit/delete your own messages.
- Message reactions from either partner.
- Read receipts (`Sent` / `Read`).
- URL-based photo, GIF, video, voice-note, and link attachments.
- Optional love/sparkle/celebration message effects.
- Chat payloads remain couple-scoped, with creator-only edit/delete and dedicated safe reaction/read actions.

### Security

- `Log out all devices` invalidates every JWT for that account using a token-version epoch.
- Existing V1.1 tokens remain compatible until a logout-all action increments the token version.
- Basic in-memory throttling on login, registration, and password-recovery routes.
- Generic feature payload size is capped.
- Profile photos can use authenticated private media uploads or validated HTTPS URLs.
- `.env` remains git-ignored. Rotate secrets before public deployment if they were exposed during development.

### Validation performed

```text
npm --workspace server run typecheck  PASS
npm --workspace client run typecheck  PASS
npm --workspace server run build      PASS
```

The final Vite bundle cannot be produced inside the Linux repair environment because the uploaded `node_modules` contains Windows Rollup optional binaries. This is a platform mismatch rather than a TypeScript failure. On the Windows development machine, the existing local setup should run normally; if Rollup reports an optional-dependency error, run `npm install` once and then `npm run build`.

## V1.3 visual milestone

V1.3 rebuilds the visual identity around the two-person ANVIVV concept. The dashboard is now a denser editorial bento instead of a sparse card grid, navigation is grouped by purpose, the login page introduces both ANVI and VIV visual identities, and theme-aware scrapbook/sports-luxury details are applied across the app. See `V1.3_CHANGES.md` for the full visual changelog.

## V1.4 personal-worlds milestone

V1.4 adds a dedicated couple/profile spread, editable relationship constants, per-account decoration/card/motion/chat-wallpaper preferences, a real animated Surprise Box opening flow with server-recorded opens, and feature-specific visual treatments for Songs, Places, Dates, Bucket List, Story, and Achievements. See `V1.4_CHANGES.md` for details.

## V1.5 chat-gallery milestone

V1.5 adds authenticated gallery-style photo/video sharing to Chat. Users can choose media directly from their phone/computer gallery, send up to six items in one message, browse shared Photos/Videos folders inside Chat, and open uploads through authenticated media endpoints rather than public file URLs. Local files are stored in couple-specific folders under `server/uploads/`; MongoDB stores only media metadata and IDs. See `V1.5_CHANGES.md` for the complete details and deployment caveat about moving media to durable object storage before production.

## V1.6 production + cinematic archive milestone

V1.6 replaces the production local-disk media dependency with a configurable storage layer that defaults to MongoDB GridFS in production. With MongoDB Atlas, private chat photos/videos now survive application-host restarts without becoming public files. It also adds one-URL production serving, Render/Docker deployment configuration, a local-to-GridFS migration command, cinematic Memory detail + timeline view, a richer Journal reader, personal data export, a global error boundary, offline status feedback, and lightweight PWA caching. See `V1.6_CHANGES.md` and `DEPLOYMENT.md`.

## V1.7 gallery-media milestone

V1.7 extends the authenticated media system beyond Chat. Memories can now upload photos and videos directly from a phone/computer gallery, and Love Journal can upload photos plus real voice-note files. Private Memory/Journal media inherits the entry privacy state, secure media rendering works throughout the dashboard/archive/journal UI, and editing/deleting content cleans up associated uploads. See `V1.7_CHANGES.md` for the full changelog.


## V1.8 release/security milestone

V1.8 adds real chat online/typing/last-seen presence, microphone voice recording, secure gallery profile photos, a living Memory photo strip, persistent per-device auth sessions, individual device revocation, guarded account/world deletion, DB-aware health checks, stronger no-cache/private-media behavior, and clean Windows release tooling. Existing V1.7 login tokens require one fresh login after upgrade because V1.8 tokens are bound to a server-side session. See `V1.8_CHANGES.md` for the full release notes.

## V1.9 Pinterest Corner milestone

V1.9 adds the Pinterest Corner using Pinterest's official OAuth flow instead of embedding or imitating the whole Pinterest website. Each ANVIVV user can connect their own Pinterest account, browse available boards and Pins in a private ANVIVV masonry view, search the loaded inspiration, and send a Pin into the shared Bucket List with **Save to dreams**. Access and refresh tokens are encrypted server-side and never exposed to the browser. Pinterest developer credentials/approval are external prerequisites; see `PINTEREST-SETUP.md` and `V1.9_CHANGES.md`.


## V2.0 Our Story Universe milestone

V2.0 adds the signature **Our Story Universe** page and authenticated `/api/v1/universe` aggregation endpoint. It connects the existing relationship rooms instead of treating them as separate CRUD modules, with a relationship pulse, constellation, unified timeline, automatic Memory↔Song/Place/Dream threads, stronger ANVI/VIV visual differentiation, and private chat search. See `V2.0_CHANGES.md`.

## V2.1 cinematic motion milestone

V2.1 adds route transitions, scroll choreography, theme-aware ambient motion, tactile button feedback, animated Story Universe rooms, cinematic Memory transitions, living Journal pages, enhanced Surprise openings, and per-user Calm/Alive/Cinematic motion settings. See `V2.1_CHANGES.md`.

## V2.2 emotional gift milestone

V2.2 adds the one-time partner opening cinematic, Secret Room, Open-When letters, Future Us time capsules, Why-I-Love-You constellation, hidden-heart scavenger hunt, Relationship Rewind, Our Wrapped, and gift-preview reset flow. See `V2.2_CHANGES.md`.

## V2.3 final production hardening

V2.3 is the code-freeze release candidate. It enforces safe production environment values, HTTPS/client-origin checks, GridFS production media storage, complete Pinterest credential configuration, Pinterest request timeouts, private-site no-index protections, reproducible Windows verification with `npm ci`, a local production-secret generator, and a final deployment checklist. See `V2.3_FINAL_CHANGES.md` and `FINAL-DEPLOY-CHECKLIST.md`.
