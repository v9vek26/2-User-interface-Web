# Pinterest Corner setup — ANVIVV ♥

The Pinterest Corner is already implemented in the app. It uses Pinterest's official OAuth flow: **ANVIVV never asks for or stores a Pinterest password.** Each ANVIVV user connects their own Pinterest account independently.

## What works after connection

- Connect/disconnect Pinterest from inside Our Little World.
- Read the connected account's available boards.
- Browse Pins from all Pins or one selected board in an ANVIVV masonry view.
- Search the Pins currently loaded in the page.
- Open a Pin on Pinterest when Pinterest itself is needed.
- **Save to dreams**: turn a Pin into a shared ANVIVV Bucket List item with the source Pin/image attached.
- Pinterest access/refresh tokens are encrypted at rest and never sent to the browser.
- OAuth state is short-lived and one-time, protecting the callback flow from CSRF-style swapping.

## Local setup

1. Create/register a Pinterest developer app at Pinterest Developers.
2. Configure this exact local redirect URI in that app:

   `http://localhost:5000/api/v1/pinterest/callback`

3. In `server/.env`, add:

   ```text
   PINTEREST_APP_ID=YOUR_APP_ID
   PINTEREST_APP_SECRET=YOUR_APP_SECRET
   PINTEREST_REDIRECT_URI=http://localhost:5000/api/v1/pinterest/callback
   PINTEREST_TOKEN_ENCRYPTION_KEY=A_FRESH_RANDOM_SECRET_AT_LEAST_32_CHARACTERS
   PINTEREST_SCOPES=boards:read,pins:read,user_accounts:read
   ```

4. Restart `start-local.cmd`.
5. Open **Pinterest** in the ANVIVV sidebar and press **Connect Pinterest**.
6. Pinterest opens its own login/authorization screen. After approval it redirects back to `/pinterest` in ANVIVV.

## Production / Render

After Render gives the final domain, register this exact redirect URI in the Pinterest developer app:

`https://YOUR-RENDER-DOMAIN/api/v1/pinterest/callback`

Then set the Render secrets:

```text
PINTEREST_APP_ID=...
PINTEREST_APP_SECRET=...
PINTEREST_REDIRECT_URI=https://YOUR-RENDER-DOMAIN/api/v1/pinterest/callback
PINTEREST_TOKEN_ENCRYPTION_KEY=FRESH_RANDOM_SECRET_AT_LEAST_32_CHARACTERS
PINTEREST_SCOPES=boards:read,pins:read,user_accounts:read
```

Do not commit the real App Secret or token-encryption key.

## Pinterest API access note

Pinterest controls app/API approval and available access tiers. If Pinterest has not approved the developer app for production API access yet, the Pinterest page remains present in ANVIVV but shows that connection is not configured/available. The rest of Our Little World continues to work normally.

The current integration requests only read scopes because that is the minimum needed for browsing boards/Pins inside ANVIVV. “Save to dreams” saves into **ANVIVV's Bucket List**, not back into Pinterest. This keeps permissions minimal and makes the core relationship flow work even without Pinterest write access.
