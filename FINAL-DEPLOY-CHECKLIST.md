# ANVIVV — final deployment checklist

This is the shortest safe path from the clean release ZIP to the private live gift.

## A. Windows verification

1. Extract the newest release into a brand-new folder.
2. Do not copy `node_modules`, `.env`, `dist`, or `uploads` from any old build.
3. Double-click `verify-release.cmd`.
4. Do not deploy unless it ends with `SUCCESS`.

The verifier uses `npm ci`, TypeScript checks, and the real production build.

## B. Generate fresh production secrets

From the project folder run:

```text
npm run secrets:generate
```

Copy the values directly to Render's secret/environment controls. Do not send them in chat.

Rotate anything that has ever appeared in chat, screenshots, terminal history, or an old `.env`.

## C. MongoDB Atlas

Create a fresh Atlas database user and use a fresh password. The production database URL must not point to localhost.

Production media storage must be:

```text
MEDIA_STORAGE_DRIVER=gridfs
```

This keeps Chat, Memory, Journal, Profile and Secret Room uploads inside MongoDB/GridFS instead of temporary hosting disk.

## D. Render

Use the included `render.yaml` or create one Node web service.

Required values:

```text
NODE_ENV=production
CLIENT_ORIGIN=https://YOUR-RENDER-DOMAIN
MONGODB_URI=mongodb+srv://...
JWT_SECRET=...
COUPLE_INVITE_CODE=...
JWT_EXPIRES_IN=7d
JWT_ISSUER=our-little-world-api
JWT_AUDIENCE=our-little-world-client
BCRYPT_SALT_ROUNDS=12
MEDIA_STORAGE_DRIVER=gridfs
MEDIA_GRIDFS_BUCKET=anvivv_media
```

The host supplies `PORT`; do not hard-code a production port.

After deploy, open:

```text
https://YOUR-RENDER-DOMAIN/api/v1/health
```

Do not continue unless it reports `status: ok` and `database: connected`.

## E. Pinterest — optional until approved/configured

The rest of ANVIVV works without Pinterest credentials. When the Pinterest developer app is ready, follow `PINTEREST-SETUP.md` and add all four Pinterest credential values together.

Production startup intentionally rejects a partially configured Pinterest connection.

## F. Live account setup

Use the fresh production invite code to register exactly the two live accounts.

Then set:

- relationship start date
- names/nicknames/profile photos
- individual ANVI/VIV themes
- Secret Room content
- Open When letters
- Future Us capsule
- Why I Love You constellation
- opening photos/voice message

After testing the partner experience, use **Reset partner gift preview** from the owner account before giving her the URL.

## G. Final two-device test

Use two different devices/browsers and verify:

- login/logout
- both profiles
- Memories + private Memories
- Journal + private Journal
- Chat text/replies/reactions/read state
- gallery photo/video upload
- microphone voice message
- typing/online/last-seen
- Chat Lock
- Secret Room opening flow
- Open When and time capsule locks
- Surprise Box
- Bucket List → Memory
- Songs/Places/Dates/Story/Achievements
- Story Universe
- mobile bottom navigation
- active sessions
- data export

Do not test destructive account/world deletion on the real production database.

## H. Gift-ready rule

Once the final test passes, stop changing source code. Personalize the content, reset the partner preview, and use the live HTTPS URL as the gift.
