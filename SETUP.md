# DSA Tracker — setup

Single-user personal app. Stack: Next.js 16 (App Router) + Drizzle + Neon + Auth.js v5 + Google Sheets API (service account) + Upstash QStash + Gmail SMTP.

This guide is opinionated: every step says **what to click, what role/scope to pick, and which env var the value fills**. Follow top-to-bottom.

---

## At-a-glance: what fills each env var

| Env var | Where it comes from | Sensitive? |
|---|---|---|
| `DATABASE_URL` | Neon → pooled connection string | yes |
| `AUTH_SECRET` | Generated locally with `openssl rand -base64 32` | yes |
| `AUTH_GOOGLE_ID` | Google Cloud → OAuth 2.0 Client ID (Web application) | yes |
| `AUTH_GOOGLE_SECRET` | Same OAuth client | yes |
| `AUTH_ALLOWED_EMAIL` | Your gmail (already defaulted in `.env.example`) | no |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Service Account → Key (JSON) → base64-encoded | **yes — keep secret** |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | `client_email` field from that same JSON | no (shown in UI) |
| `GOOGLE_INITIAL_SHEET_ID` | Already set to your current tracker | no |
| `GMAIL_USER` | A **dedicated sender** gmail (must differ from your inbox) | no |
| `GMAIL_APP_PASSWORD` | Sender account → 2FA → App passwords | yes |
| `GMAIL_FROM_NAME` | Display name like `"DSA Tracker"` | no |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | `bunx web-push generate-vapid-keys` | no (public) |
| `VAPID_PRIVATE_KEY` | Same command (private half) | yes |
| `VAPID_SUBJECT` | A `mailto:` contact URL | no |
| `QSTASH_TOKEN` | Upstash console → QStash | yes |
| `QSTASH_CURRENT_SIGNING_KEY` | Upstash console → QStash | yes |
| `QSTASH_NEXT_SIGNING_KEY` | Upstash console → QStash | yes |
| `APP_URL` | Vercel production URL after first deploy | no |

> **Note**: the OAuth client (`AUTH_GOOGLE_*`) and the service account are two *separate* identities in the same Google Cloud project. The OAuth client signs **you** in to the dashboard. The service account reads/writes **the sheet**. Do not conflate them.

---

## 1. Neon Postgres (5 min)

1. Go to https://console.neon.tech and sign in with your gmail.
2. **New Project**: name it `dsa-tracker`, region near you (Singapore/Mumbai if in India).
3. After creation, the dashboard shows a **Connection string** panel.
4. Select **Pooled connection** (not Direct). Copy the string — it looks like:
   ```
   postgresql://<user>:<password>@ep-xxx-pooler.<region>.aws.neon.tech/neondb?sslmode=require
   ```
5. Paste into `.env.local` as `DATABASE_URL`.

**No roles to assign** — Neon's default user has full DB-owner rights, which is what you want.

---

## 2. Google Cloud project (one-time)

1. Go to https://console.cloud.google.com.
2. Click the project dropdown (top-left, next to "Google Cloud") → **New Project**.
3. Name: `dsa-tracker`. Leave organization as "No organization". Click **Create**.
4. Once created, make sure the project selector shows `dsa-tracker` for the rest of these steps.
5. **Enable the Google Sheets API**:
   - Left nav → **APIs & Services** → **Library**.
   - Search "Google Sheets API" → click result → **Enable**.

You do **not** need to enable any other API. The Drive API is *not* required (we use the Sheets API directly, and the user shares the sheet manually rather than going through OAuth Drive access).

---

## 3. Service account — for reading/writing the sheet (10 min)

This is the bot identity that your cron + write-back logic uses. It has no human OAuth flow.

1. Left nav → **IAM & Admin** → **Service Accounts** → **+ Create Service Account**.
2. **Service account details**:
   - Name: `dsa-tracker-sa`
   - ID: auto-fills to `dsa-tracker-sa`
   - Description: `Sheets read/write for DSA tracker`
   - Click **Create and continue**.
3. **Grant this service account access to project** (the IAM-roles step):
   - **Leave this empty. Click Continue.**
   - The Sheets API does NOT use IAM roles. Access is granted *by sharing the sheet*, not by IAM. Adding any role here is unnecessary and gives the SA broader access than it should have.
4. **Grant users access to this service account**:
   - **Leave this empty. Click Done.**
5. You're now on the Service Accounts list. Click into `dsa-tracker-sa`.
6. Note the **Email** field — it looks like `dsa-tracker-sa@dsa-tracker-xxxxxx.iam.gserviceaccount.com`. **Copy this** → `GOOGLE_SERVICE_ACCOUNT_EMAIL`.
7. Top tab bar → **Keys** → **Add Key** → **Create new key** → **JSON** → **Create**.
   - A file like `dsa-tracker-xxxxxx-xxxxxxxxxxxx.json` downloads. Treat it as a password.
8. Base64-encode the whole file and paste into `GOOGLE_SERVICE_ACCOUNT_JSON`:
   ```bash
   base64 -i ~/Downloads/dsa-tracker-*.json | pbcopy
   ```
   (The app supports raw JSON too, but multi-line raw JSON breaks `.env` parsing — base64 sidesteps that.)
9. **Delete the downloaded JSON file** once it's in your env. The file in `~/Downloads/` is now a leaked credential if anything copies that folder.

### Share the tracker sheet with the service account

10. Open https://docs.google.com/spreadsheets/d/1hiktMz34UUdxBCGrcLIkKk00WQK6eOEKGtCm2tLF9AI/edit (your current tracker).
11. Top-right **Share** → paste the SA email from step 6.
12. **Role: `Editor`**. (Not Viewer — the app writes status back to the sheet. Not Owner — the SA shouldn't own your data.)
13. **Uncheck "Notify people"** (no point emailing a bot).
14. Click **Share**.

You can revoke this later by removing the SA from the sheet's share list. If you ever swap to a new sheet via the dashboard, you'll need to re-share that new sheet with the same email.

---

## 4. OAuth client — for **you** signing in to the dashboard (5 min)

This is a separate identity from the service account. It's only used by Auth.js to authenticate **you** as the dashboard user.

### Configure the consent screen first

1. Left nav → **APIs & Services** → **OAuth consent screen**.
2. **User type**: select **External** → **Create**.
   - "Internal" is only available to Google Workspace orgs. As a personal gmail user, you must use External.
3. **App information**:
   - App name: `DSA Tracker`
   - User support email: your gmail
   - App logo: skip
4. **Developer contact information**: your gmail. **Save and continue**.
5. **Scopes**:
   - Click **Add or remove scopes**.
   - Select these three (search by name):
     - `.../auth/userinfo.email`
     - `.../auth/userinfo.profile`
     - `openid`
   - **Do NOT add any Sheets/Drive scopes here** — Sheets access is via the service account, not your user OAuth.
   - **Update** → **Save and continue**.
6. **Test users**:
   - **+ Add Users** → enter `srivishal.sivasubramanian@gmail.com` → **Add** → **Save and continue**.
   - While the app is in "Testing" status (which it will stay in — you won't publish it), only listed test users can sign in. That's fine because there's only one user.
7. **Summary** → **Back to Dashboard**.

> **Why keep "Testing" status?** Publishing the app would force Google through a verification review that's only meant for multi-user public apps. "Testing" works forever for personal use. The only caveat is "OAuth refresh tokens expire every 7 days in Testing mode" — that does NOT affect this app because Auth.js v5 uses database sessions (not refresh tokens) for the dashboard. The Sheets API uses the service account, which has no refresh token at all.

### Create the OAuth client itself

8. Left nav → **APIs & Services** → **Credentials** → **+ Create Credentials** → **OAuth client ID**.
9. **Application type**: **Web application**.
10. Name: `DSA Tracker Web`.
11. **Authorized JavaScript origins** — add both:
    - `http://localhost:3000`
    - `https://<your-vercel-domain>` (add this after first deploy; you can come back and edit)
12. **Authorized redirect URIs** — add both:
    - `http://localhost:3000/api/auth/callback/google`
    - `https://<your-vercel-domain>/api/auth/callback/google`
13. **Create**. A dialog shows the **Client ID** and **Client Secret**.
14. Copy → `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

---

## 5. Gmail App Password — for sending emails (3 min)

App passwords are 16-character passwords that bypass 2FA prompts. They're how Nodemailer + Gmail SMTP authenticates without a full OAuth flow.

> **IMPORTANT — use a *separate* Gmail as the sender.** Gmail does **not** raise a
> "new mail" notification for a message you send to yourself. If `GMAIL_USER`
> (the sender) is the same account you receive at, the reminder lands silently in
> your inbox with no notification. Create a **dedicated second Gmail** (e.g.
> `dsa-tracker-bot@gmail.com`) and use *its* address + app password as the sender.
> The recipient stays your real signed-in account (`AUTH_ALLOWED_EMAIL`).

1. Create/sign in to the **sender** Gmail account (the dedicated one).
2. Go to https://myaccount.google.com/security **for that account**.
3. **2-Step Verification** must show **On**. If it doesn't, turn it on first (you can't create App passwords without 2FA).
4. In the same page's search bar, type "App passwords" → click the result (or go to https://myaccount.google.com/apppasswords).
5. **App name**: `DSA Tracker SMTP`. Click **Create**.
6. A modal shows a 16-character password like `abcd efgh ijkl mnop`. **Copy the whole thing including spaces** (or strip the spaces — either works) → `GMAIL_APP_PASSWORD`.
7. `GMAIL_USER` = the **sender** gmail address (the dedicated one, NOT your inbox).
8. Set `GMAIL_FROM_NAME="DSA Tracker"` (or any display name you like).

> If you ever want to revoke this app's email send access, return to App passwords and delete the `DSA Tracker SMTP` entry. The rest of the app keeps working — emails stop sending.

---

## 5b. Web Push (VAPID) — for browser/PWA notifications (2 min)

The app can also send **Web Push** notifications (desktop browsers, Android, and
iOS **as an installed PWA** — iOS 16.4+ requires Add-to-Home-Screen first).

1. Generate a VAPID key pair (run once):
   ```bash
   bunx web-push generate-vapid-keys --json
   ```
2. Copy the values into env:
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` = the `publicKey` (exposed to the browser — required there to subscribe).
   - `VAPID_PRIVATE_KEY` = the `privateKey` (server-only — keep secret).
   - `VAPID_SUBJECT` = a contact URL, e.g. `mailto:you@gmail.com`.
3. In **Settings → Daily email reminder → Browser notifications**: click **Install app** (or, on iPhone, Share → Add to Home Screen), then **Enable browser notifications**, then **Send test notification** to confirm.

Push fires at the same reminder times as the email, toggled independently from the email channel.

---

## 6. Upstash QStash — for scheduling (3 min)

1. Sign up at https://console.upstash.com using your gmail.
2. Top nav → **QStash**.
3. On the QStash page, look for the **Request Builder** sidebar or **Details** card — it shows three values:
   - **QSTASH_TOKEN** (a long string starting with `eyJ…` — used by the app to *publish* schedules)
   - **QSTASH_CURRENT_SIGNING_KEY** (starts with `sig_…`)
   - **QSTASH_NEXT_SIGNING_KEY** (also `sig_…`)
4. Copy all three into the matching env vars.

The two signing keys exist so QStash can rotate keys without downtime — the verifier in `lib/qstash/verify.ts` accepts either.

**No role assignment needed** — your Upstash account owns its own QStash instance.

---

## 7. Generate `AUTH_SECRET` (10 seconds)

```bash
openssl rand -base64 32
```

Paste into `AUTH_SECRET`. This signs the Auth.js session cookie. Rotating it logs everyone out (only you), so don't change it casually.

---

## 8. Vercel deploy (5 min, after everything above)

1. Install the CLI if you haven't: `bun add -g vercel` (or `npm i -g vercel`).
2. From the project root: `vercel link` → follow the prompts (create new project named `dsa-tracker`, scope to your account).
3. Push all env vars to Vercel:
   - **Easiest**: paste each one in the Vercel dashboard (Project → Settings → Environment Variables) for the **Production** environment.
   - Or use the CLI: `vercel env add DATABASE_URL production` (repeat for each).
4. Deploy: `vercel --prod`.
5. Copy the resulting production URL (e.g. `https://dsa-tracker.vercel.app`) and set `APP_URL` to it — both locally in `.env.local` and as a Production env var in Vercel.
6. Redeploy once more so the cron handlers know their own URL: `vercel --prod`.
7. Go back to **Google Cloud → OAuth client → Authorized origins / redirect URIs** and replace the placeholder with the real `https://dsa-tracker.vercel.app` (and its `/api/auth/callback/google`).

---

## 9. First-run checklist

After everything is set, locally:

```bash
bun install
cp .env.example .env.local              # then fill in values
bun run db:migrate                      # applies the schema to Neon
bun run dev                             # http://localhost:3000
```

In your browser:

1. Open http://localhost:3000 → sign in with the allow-listed gmail. Other accounts will be rejected at the OAuth callback.
2. You should land on **Overview**. The first request auto-seeds the initial sheet (using `GOOGLE_INITIAL_SHEET_ID`) if you shared it with the service account in step 3.12. If you see "No active sheet", go to **Settings** and check for an error message there — almost always it's a missing share or a wrong service-account email.
3. Go to **Settings** → click **Provision cron schedules** once. This creates the 15-min sheet-sync schedule and the weekly LeetCode-index refresh in QStash. Idempotent — safe to click again.
4. In **Settings → Daily email reminder**: toggle **Enabled**, pick a send time + timezone, click **Save**. The save also provisions the email schedule.
5. Click **Send test now** — check your inbox.

---

## 10. Verifying things work

| Check | How |
|---|---|
| Auth allowlist | Sign in with any other Google account → blocked at callback |
| Sheet sync | Settings → **Sync now** → toast shows 242 rows |
| Dashboard math | `/overview` → matches "📊 Dashboard" sheet's totals (34 Done / 14.05% at time of writing) |
| LeetCode slugs | `/problems` → any "LC" link opens `https://leetcode.com/problems/<slug>/` |
| Sheet write-back | Change a status in dashboard → reload Google Sheet → cell updates within ~2s |
| Hot-swap | Settings → paste a different sheet URL → **Swap** → dashboard re-syncs against the new one |
| Schema-drift guard | Paste a sheet whose header row differs → swap is blocked with a column diff |
| Email render | `/api/email/preview` in a browser (must be signed in) |

---

## Local development quirks

- **QStash can't reach `localhost`**. To test cron endpoints locally, use the dev bypass header:
  ```bash
  curl -X POST http://localhost:3000/api/cron/sync-sheet \
    -H "x-cron-secret: $(grep AUTH_SECRET .env.local | cut -d= -f2- | tr -d '"')"
  ```
  In production, the same endpoint refuses requests without a valid `Upstash-Signature`.

- **OAuth redirect mismatches** are the #1 source of "sign-in just bounces back to /". The redirect URI in the Google Console must match what the browser hits *exactly* — `localhost` vs `127.0.0.1` matters, as does `http` vs `https`, and the path must be exactly `/api/auth/callback/google`.

- **Drizzle migrations**: run `bun run db:generate` after schema edits, then `bun run db:migrate` to apply. The generated SQL is committed under `db/migrations/`.

---

## Permissions summary (TL;DR)

| Thing | Where it gets permission | What permission |
|---|---|---|
| Service account → your sheet | Sheet's Share dialog | **Editor** |
| Service account → Google Cloud project | Not granted any IAM role | (intentionally none) |
| OAuth app → you | OAuth consent screen → Test users | Listed by email |
| OAuth app → Google APIs | Consent screen → Scopes | `openid`, `userinfo.email`, `userinfo.profile` only |
| Gmail SMTP → your inbox | App passwords | Send-as-you |
| QStash → your app | `Upstash-Signature` header verified per request | Cryptographic only |
| Vercel → your code | `vercel link` | Project-scoped |
| Neon → your DB | Default role from the connection string | DB owner |

---

## Files of interest

- `db/schema.ts` — Drizzle schema
- `lib/sheets/{client,parse,validate,pull,push,swap}.ts` — Google Sheets integration
- `lib/leetcode/{resolve,index-refresh,url}.ts` — LeetCode slug cache
- `lib/notifications/{stats,render,send,schedule}.tsx?` — email pipeline
- `app/api/cron/*` — QStash-driven endpoints (also accept dev bypass via `x-cron-secret`)
- `app/(dashboard)/*` — pages
- `proxy.ts` — Next.js 16 auth proxy (formerly `middleware.ts`)
