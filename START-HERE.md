# START HERE — ANVIVV ♥

This is the clean V2.3 final release candidate.

## Local Windows run

1. Make sure the **MongoDB** Windows service is running.
2. Double-click **`start-local.cmd`**.
3. On the first launch, it creates `server/.env` with fresh local-only secrets, installs dependencies, starts the API + website, and opens `http://localhost:5173`.
4. The private invite code is printed only in your local command window and is also stored in `server/.env`.
5. Register at most two accounts with that same invite code.

If you upgraded from an older build and copied an existing local database, sign in again once: modern ANVIVV tokens are tied to server-side device sessions.

## Before public deployment

1. Double-click **`verify-release.cmd`** on Windows and require a full PASS.
2. Use a **fresh MongoDB Atlas** database/user.
3. Generate fresh production `JWT_SECRET`, `COUPLE_INVITE_CODE`, and Atlas password. Never reuse anything previously pasted into chats/screenshots.
4. Follow **`DEPLOYMENT.md`** for the one-URL Render deployment.

## Which project is this?

**NEW:** `our-little-world-anvivv-chatgpt-v2.3`

Treat V2.2/V2.1/V2.0/V1.9 and every older folder as backups only. Do not merge them back into this release.

## Pinterest Corner

The code is included. Pinterest account login requires a Pinterest developer app ID/secret and registered redirect URI. Follow `PINTEREST-SETUP.md`; you can do this after the normal local verification or during deployment.

## Signature experience

Open **Story Universe** after login to see Memories, Journal, Songs, Places, Dreams and Story chapters connected in one relationship view. See `V2.0_CHANGES.md`.

## Cinematic motion

V2.1 adds the full motion pass. In **Settings → Visual personality → Motion**, choose **Cinematic** for the strongest experience. **Alive** keeps most motion with less 3D depth, while **Calm** is the low-motion option. The operating-system reduced-motion preference always wins for accessibility. See `V2.1_CHANGES.md`.

## Secret Room (V2.2)

Open **Secret Room ♥** after the owner signs in. Personalize the one-time opening cinematic, record a voice message, add love reasons, seal Open-When letters, create Future Us time capsules, and enable the seven-heart scavenger hunt **before the partner’s gift login**. The page includes a Gift Readiness checklist so you can see what still needs a personal touch. See `V2.2_CHANGES.md`.

## Personalize before the gift

Before the partner’s final login, follow **`PERSONALIZE-BEFORE-GIFT.md`**. If you test using the partner account, use **Secret Room → Reset partner gift preview ↺** from the owner account afterward so the real handoff still behaves like a first opening.

## Final production hardening (V2.3)

Before deployment, read **`FINAL-DEPLOY-CHECKLIST.md`**. V2.3 adds strict production environment checks, private-site no-index protection, Pinterest request timeouts, reproducible `npm ci` verification, and a safe production secret generator. Run `npm run secrets:generate` only on your own machine and copy the generated values directly into the hosting secret manager.
