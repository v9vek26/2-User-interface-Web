# ANVIVV — production deployment

The production build runs as **one web service**: Express serves both the API and the compiled React app. Both people therefore use one HTTPS URL and the browser calls the same-origin `/api/v1` API.

## Production architecture

- React/Vite frontend → `client/dist`
- Express API → `server/dist`
- MongoDB Atlas → application data + private GridFS media
- `MEDIA_STORAGE_DRIVER=gridfs` → Chat/Memory/Journal/Profile uploads survive host restarts
- Authentication → JWT + persistent server-side device session
- Every protected query/media read derives `coupleId` from the authenticated server identity

## 1. Final local verification on Windows

On the clean release folder, double-click:

```text
verify-release.cmd
```

It installs platform-correct dependencies, runs both TypeScript checks, and builds the production client/server. You can do the same manually:

```bash
npm ci
npm run typecheck
set VITE_API_URL=/api/v1
npm run build
```

## 2. Rotate production secrets

Never reuse secrets that appeared in chat, screenshots, logs, source control, or old `.env` files.

Create fresh values for:

- `JWT_SECRET` — cryptographically random, at least 32 characters
- `COUPLE_INVITE_CODE` — private, at least 16 characters
- MongoDB Atlas database-user password

Do **not** commit `server/.env`. The release ZIP intentionally contains no real `.env`.

## 3. MongoDB Atlas

Create an Atlas cluster and an application database user with read/write access to the app database. Allow the deployment service to connect and use the Atlas `mongodb+srv://...` connection string for `MONGODB_URI`.

GridFS uses the same Atlas database and creates its bucket collections automatically on the first upload.

A fresh Atlas database will not automatically contain accounts/data from your local MongoDB. For a gift-ready fresh deployment, the simplest path is to register the two live accounts again using the fresh production invite code. If local data must be preserved, migrate the MongoDB database separately before launch.

## 4. Render — one URL

The repository includes `render.yaml`.

1. Push the **clean release folder** to a private GitHub repository.
2. In Render, create a Blueprint/Web Service from that repository.
3. Enter the secret environment variables below.
4. After Render gives the final HTTPS hostname, set `CLIENT_ORIGIN` to that exact origin (no trailing path).
5. Deploy/redeploy.
6. Open `/api/v1/health`; it should report `status: ok` and `database: connected`.
7. Open the root URL and create/login to the two private accounts.

Required production values:

```text
NODE_ENV=production
CLIENT_ORIGIN=https://YOUR-LIVE-DOMAIN
MONGODB_URI=mongodb+srv://...
JWT_SECRET=FRESH_RANDOM_SECRET
COUPLE_INVITE_CODE=FRESH_PRIVATE_INVITE
JWT_EXPIRES_IN=7d
JWT_ISSUER=our-little-world-api
JWT_AUDIENCE=our-little-world-client
BCRYPT_SALT_ROUNDS=12
MEDIA_STORAGE_DRIVER=gridfs
MEDIA_GRIDFS_BUCKET=anvivv_media
```

`render.yaml` builds the browser with `VITE_API_URL=/api/v1` so there is no production localhost dependency.



## Pinterest Corner (optional but recommended)

ANVIVV V1.9 includes an official Pinterest OAuth integration. Pinterest controls developer-app approval, so this is configured separately from MongoDB/Render.

After the final live domain exists, register this callback in the Pinterest developer app:

```text
https://YOUR-LIVE-DOMAIN/api/v1/pinterest/callback
```

Then add these Render values:

```text
PINTEREST_APP_ID=YOUR_PINTEREST_APP_ID
PINTEREST_APP_SECRET=YOUR_PINTEREST_APP_SECRET
PINTEREST_REDIRECT_URI=https://YOUR-LIVE-DOMAIN/api/v1/pinterest/callback
PINTEREST_TOKEN_ENCRYPTION_KEY=FRESH_RANDOM_SECRET_AT_LEAST_32_CHARACTERS
PINTEREST_SCOPES=boards:read,pins:read,user_accounts:read
```

The app remains fully usable if Pinterest is not configured; only the Connect Pinterest action stays disabled. See `PINTEREST-SETUP.md`.

## Existing local media

Production uploads go directly to GridFS. If you intentionally migrate an existing MongoDB database containing old local `MediaAsset` records, first place the matching old files under `server/uploads` and run:

```bash
npm --workspace server run media:migrate:gridfs
```

The migration covers Chat, Memories, Journal, Profile, images, videos, and supported audio; it removes the local file only after the GridFS/database update succeeds.

## Production password recovery note

Password change inside an authenticated account works normally. The forgot-password endpoint creates secure expiring reset tokens and avoids account enumeration; however, this source release does **not** bundle a transactional email provider. In local development the reset token is displayed for testing. Before relying on public self-service “Forgot password?”, connect an email provider or keep the two account credentials safely stored. This limitation does not affect normal login, password change, sessions, logout-all, or account deletion.

## Final two-account QA

Use both accounts (ideally one phone + one desktop) and verify:

- create/login/logout for both people
- partner profile + relationship date
- ANVI/VIV theme preferences persist independently
- shared vs private Memories and Journal entries
- Memory photo/video gallery uploads
- Journal photo + voice-note uploads
- Chat text/replies/reactions/read state
- Chat photos/videos/microphone voice messages
- Chat online/typing/last-seen presence
- Chat Lock
- Surprise lock/unlock behavior
- Important Dates countdowns
- Bucket List → Memory flow
- Songs, Places, Story, Achievements
- profile photo upload
- active-device list + revoke another device
- logout all devices
- mobile bottom navigation + responsive layouts
- data export

Only test **Delete my account / Delete our entire world** on disposable test accounts or a disposable database; those actions are intentionally destructive.

## After deployment

- Keep the GitHub repository private.
- Keep Atlas/Render secrets only in their secret managers.
- Never put a real `.env` back into the distributable ZIP/repository.
- If any secret is accidentally exposed, rotate it immediately.
