# Kade

A mobile-first focus timer for students — offline-first React PWA with accounts,
cloud sync, ambient sounds, gamified progress, a distraction plan, and real push
reminders.

## Stack

- **Frontend**: React 18, Vite 5, TypeScript, Tailwind CSS 3, framer-motion
- **Data**: Dexie (IndexedDB) offline-first store with last-write-wins sync
- **Backend**: Supabase (Postgres + Auth + Row-Level Security + Edge Functions)
- **Payments**: RevenueCat Web Billing with server-verified subscription webhooks
- **PWA**: `vite-plugin-pwa` (Workbox service worker + manifest)
- **Notifications**: self-hosted Web Push (VAPID) via Supabase Edge Functions + pg_cron
- **Monitoring**: Sentry (client + edge functions)
- **Product analytics**: PostHog Cloud (optional, autocapture and session replay disabled)

## Local development

```bash
npm install
cp .env.example .env      # fill in the VITE_* values
npm run dev               # http://localhost:5173
```

If `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are unset, the app runs in
local-only mode (no accounts, no sync).

### PostHog analytics

Create a PostHog Cloud project on the free plan, then set `POSTHOG_KEY` to
its project key. The default host is PostHog US Cloud; for an EU project, set
`POSTHOG_HOST=https://eu.i.posthog.com`. Analytics stays disabled when the
project key is empty.

The app records named page views and basic account, task, onboarding, and focus
session events. Automatic click capture and session replay are disabled.
Analytics events do not include names, email addresses, task text, invite codes,
or other user-entered content.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Production build (emits the service worker) |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | ESLint |

### Cloud mobile builds

GitHub Actions can build the Android APK and iOS Simulator app without a local
Android Studio or Xcode installation. Push to `main`, or manually start
**Build Android APK** or **Build iOS Simulator App** from the repository's
Actions tab. Download the resulting artifact from the completed run; artifacts
are retained for 7 days.

The Android `kade-android-debug` artifact contains a debug APK that can be
sideloaded on an Android phone. The iOS `kade-ios-simulator` artifact is only
for an iOS Simulator and cannot be installed on a physical iPhone. Installing
on an iPhone requires a signed build, usually distributed through TestFlight.
That requires Apple Developer Program membership and App Store Connect signing
credentials stored as GitHub Actions secrets; never commit signing credentials
to the repository.

## Environment variables

See `.env.example`. Browser vars are prefixed `VITE_`. Supabase Edge Function
secrets are set with `supabase secrets set` and are documented in the same file.

## Database

Migrations live in `supabase/migrations` and must be applied to the project
before signed-in sync will work.

```bash
supabase link --project-ref <ref>
supabase db push          # applies 0001..00X
```

Or paste each file into the Supabase SQL editor in order.

### Authentication email

The branded signup confirmation and password recovery templates are in
`supabase/templates/confirmation.html` and `supabase/templates/recovery.html`.
In Supabase Dashboard, open **Authentication → Email Templates**, paste each file's
HTML into **Confirm signup** and **Reset password**, and use the subjects
**Confirm your Kade account** and **Reset your Kade password**, respectively.
Keep the `{{ .ConfirmationURL }}` placeholders intact. Set the Auth Site URL and
allowed redirect URLs to the deployed Kade domain (for example,
`https://app.cadencefocus.app`) so email links return users to the app.

Before launch, enable **Confirm email** in Supabase under
**Authentication → Providers → Email**. This is required so an account is usable
only after the owner verifies the signup address. The app also shows resend
confirmation actions and blocks unconfirmed sessions locally.

| Migration | Purpose |
| --- | --- |
| `0001_init` | tasks / focus_sessions / preferences / profile + RLS |
| `002_task_reminders` | task reminder preference |
| `003_blocking_rules` | blocking rules preference |
| `004_subscriptions` | subscription records (initially PayPal) |
| `005_payment_security` | client cannot self-assign Pro |
| `006_daily_goal` | daily goal preference |
| `007_push` | push subscriptions + profile timezone |
| `008_reminder_cron` | schedules the hourly reminder dispatcher |
| `009_rate_limits` | server-side rate limiting for Edge Functions |
| `010_revenuecat` | RevenueCat subscription metadata and webhook event tracking |
| `011_revenuecat_atomic_events` | atomically orders and applies RevenueCat webhook events |
| `012_weekly_leaderboard` | opt-in aliases and private weekly aggregate rankings |
| `013`–`020` | leagues, exact focus time, billing, push hardening, security hardening, and shared rooms |
| `021_launch_hardening` | launch validation constraints and hot-path database indexes |

The weekly leaderboard is opt-in and shows a chosen alias with capped weekly
focus minutes only. Rankings reset Monday 00:00 UTC, with at most 120 minutes
counted per UTC day. Users can leave at any time; friend groups are not part of
the initial release.

## Edge functions

```bash
supabase functions deploy revenuecat-webhook --no-verify-jwt
supabase functions deploy send-push
supabase functions deploy dispatch-reminders --no-verify-jwt
```

Set secrets first (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SENTRY_DSN`,
`REVENUECAT_WEBHOOK_AUTHORIZATION`, `REVENUECAT_PRO_ENTITLEMENT_ID`,
`VAPID_*`, `CRON_SECRET`). Set `VITE_REVENUECAT_WEB_API_KEY` in Vercel.

In RevenueCat, connect Stripe to a Web Billing app, create monthly and annual
products, and attach them to the current offering using the exact package
identifiers `rc_monthly` and `rc_annual`. Grant both products the
`pro` entitlement. Create and publish a RevenueCat dashboard Paywall for web,
attach it to the current offering, and include both packages and a purchase
button. Configure a
webhook to `https://<ref>.supabase.co/functions/v1/revenuecat-webhook` and set
its Authorization header to the exact value stored in
`REVENUECAT_WEBHOOK_AUTHORIZATION`.

The PayPal webhook remains available for subscriptions sold before the
RevenueCat migration; new checkout uses RevenueCat.

## Push notifications (Web Push)

Kade sends real push reminders via a service worker + Supabase, no third
party.

1. **Generate a VAPID keypair** (once):

   ```bash
   npx web-push generate-vapid-keys
   ```

   - Public key → `VITE_VAPID_PUBLIC_KEY` (browser) **and** `VAPID_PUBLIC_KEY` (edge secret)
   - Private key → `VAPID_PRIVATE_KEY` (edge secret only)
   - `VAPID_SUBJECT` → `mailto:` address

2. Users enable reminders in **Profile → Notifications**; the browser asks for
   permission from that gesture and the device subscription is stored in
   `push_subscriptions`.

3. Configure the hourly dispatcher schedule — see
   `supabase/migrations/008_reminder_cron.sql` and the deployment instructions.
   Session and due-task nudges are sent from 16:00 local onward; the evening
   summary is sent from 18:00 local onward. `reminder_log` prevents duplicate
   successful sends and failed delivery attempts are retried on the next run.

4. **iOS**: Web Push requires iOS 16.4+, the app **installed to the home screen**,
   and permission granted from a tap. Android/Chrome works from the browser tab.

## Native push notifications (Android and iOS)

Native apps use Firebase Cloud Messaging (FCM); browser/PWA installs continue to
use the Web Push flow above.

1. Create Android and iOS apps in the same Firebase project. Use
   `app.cadence.focus` as each app's application/bundle ID.
2. Download `google-services.json` to `android/app/`. Download
   `GoogleService-Info.plist` to `ios/App/App/` and add it to the App target's
   **Copy Bundle Resources** in Xcode. These Firebase config files are ignored
   by Git.
3. In the Apple Developer account, enable Push Notifications for the iOS App ID
   and upload an APNs authentication key under Firebase Project Settings →
   Cloud Messaging. Debug signing uses the development APNs environment;
   Release signing uses production.
4. Apply `supabase/migrations/022_native_push.sql`. Create a Firebase service
   account with permission to send FCM messages, then set the following
   Supabase Edge Function secrets (the private key stays server-side):

   ```sh
   supabase secrets set \
     FIREBASE_PROJECT_ID=your-project-id \
     FIREBASE_CLIENT_EMAIL=service-account@your-project-id.iam.gserviceaccount.com \
     FIREBASE_PRIVATE_KEY='-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n'
   ```

5. Deploy `dispatch-reminders` and `send-push`. Users enable notifications in
   **Profile → Notifications**; the native FCM token is attached to their
   account and receives the same scheduled reminders as Web Push.
6. Sync and open the native projects with `npm run native:sync`, then
   `npm run android` or `npm run ios`. iOS builds and simulator/device installs
   require macOS, Xcode, Firebase/APNs setup, and a signing team.


## Deploy

The app is deployed on Vercel (SPA rewrites in `vercel.json`). Set the `VITE_*`
variables, including `VITE_REVENUECAT_WEB_API_KEY`, and (if enabled)
`POSTHOG_KEY` and `POSTHOG_HOST`, in the Vercel project, then deploy.

## Architecture notes

- **Offline-first**: all reads/writes hit IndexedDB; a sync queue pushes to
  Supabase when online. Conflicts resolve last-write-wins on `updated_at`
  (epoch millis).
- **Guest mode**: browse and use the app without an account. Data is local only
  and is adopted into the account on first sign-in.
- **Distraction plan**: Kade cannot close other apps from the browser; the
  feature is an honest reminder/plan, not a system-level blocker.
- **Focus audio**: soundscapes are generated in-browser with the Web Audio API;
  there are no radio streams or external audio files. Browsers may suspend
  audio playback when the app is backgrounded.

## Avatar artwork attribution

Character avatar designs use **Adventurer** by Lisa Wischofsky, provided by
[DiceBear](https://www.dicebear.com/styles/adventurer/), under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The avatars are
generated locally as SVGs with DiceBear; the profile picker selects curated
seeds. The original source is the [Adventurer Figma community file](https://www.figma.com/community/file/1184595184137881796).
