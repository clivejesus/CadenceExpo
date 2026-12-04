# Cadence Expo

Cadence Expo is the cross-platform Android, iOS, and web application for
Cadence. It uses Expo Router and React Native while keeping the original
Cadence visual language and Supabase-backed account model.

## Requirements

- Node.js and npm
- Android Studio and an Android SDK for local Android builds
- Xcode on macOS for local iOS builds
- A Supabase project for accounts, cloud sync, leaderboard, and push services

## Setup

```powershell
npm ci
Copy-Item .env.example .env
```

Fill in the `EXPO_PUBLIC_*` values needed for your deployment in `.env`.
`EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` enable accounts
and cloud sync. Without them, the app runs in local guest mode.

Run the app:

```bash
npm start
npm run web
npm run android
npm run ios
```

For native development builds, use `npx expo run:android` or
`npx expo run:ios` in the required platform toolchain. iOS local builds require
macOS and Xcode. Native audio and in-app purchases need a development build;
they are not fully testable in Expo Go.

## Validation and export

```bash
npm run typecheck
npx expo config --type public
npm run export
```

`npm run export` creates static web output and bundles the Android and iOS
JavaScript assets in `dist`. The script limits Metro to one worker to avoid
excessive memory use during all-platform exports. The generated `dist/` output
is ignored by Git.

## Free launch

The app currently launches with all focus sounds and distraction planning
available to everyone. The subscription screen and provider integrations are
retained but hidden from the normal app flow. This is controlled by
`src/lib/featureAccess.ts`; only disable `FREE_LAUNCH` when billing is ready to
be offered.

## Environment variables

| Variable | Used for |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Public Supabase anon key; protect data with the existing RLS policies |
| `EXPO_PUBLIC_VAPID_PUBLIC_KEY` | Browser Web Push subscription key |
| `EXPO_PUBLIC_PADDLE_CLIENT_TOKEN` | Paddle.js client-side token for web checkout |
| `EXPO_PUBLIC_PADDLE_ENVIRONMENT` | `sandbox` or `production` |
| `EXPO_PUBLIC_PADDLE_MONTHLY_PRICE_ID` | Paddle monthly Pro price ID |
| `EXPO_PUBLIC_PADDLE_YEARLY_PRICE_ID` | Paddle yearly Pro price ID |
| `EXPO_PUBLIC_REVENUECAT_IOS_API_KEY` | RevenueCat iOS SDK |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY` | RevenueCat Android SDK |

`EXPO_PUBLIC_*` values are embedded in client builds and must not contain
private credentials. Keep the VAPID private key, Supabase service-role key,
RevenueCat webhook authorization, Paddle webhook secret, and Paddle checkout
signing secret in Supabase Edge Function secrets only.
`.env` files are ignored; commit only `.env.example`.

## Backend and integrations

### Supabase

Apply the migrations in the original Cadence repository's
`../Cadence/supabase/migrations` directory to the Supabase project. They define
the app tables, RLS policies, leaderboard RPC, push-subscription storage, and
RevenueCat and Paddle webhook handling. Keep the backend migrations and Edge
Functions deployed in step with the client.

### Native reminders

On iOS and Android, Profile reminder switches schedule local notifications:

- Session and due-task reminders run at 4 PM local time when their conditions
  apply.
- The daily summary runs at 6 PM when there are completed focus sessions that
  day.

The app refreshes the current day's schedule when it opens, returns to the
foreground, or relevant app data changes. Test notification permissions and
delivery on physical devices or simulators before release.

### Web Push

Web Push requires HTTPS, a supported browser, a signed-in account, and
`EXPO_PUBLIC_VAPID_PUBLIC_KEY`. The matching VAPID private key and the Supabase
service-role credentials belong in the deployed Edge Function secrets. The
backend must have the push-subscription migration and reminder dispatcher
configured. The service worker is served from `/push-sw.js`; the web host must
serve that file at the site root and route application pages to the Expo web
app.

### RevenueCat

RevenueCat is used only for iOS and Android in-app purchases. Configure the
`pro` entitlement, matching platform products, and current offering in
RevenueCat. Native purchase and restore flows require development or production
builds. Keep the RevenueCat webhook deployed so native purchase state remains
server-authoritative.

### Paddle

Paddle.js handles web checkout. Configure a client-side token and recurring
monthly/yearly Pro prices, then set the matching `EXPO_PUBLIC_PADDLE_*` values.
Do not expose Paddle API keys or webhook secrets in the app.

Deploy `create-paddle-checkout-token` with normal Supabase JWT verification and
deploy `paddle-webhook` with JWT verification disabled. Set
`PADDLE_WEBHOOK_SECRET`, `PADDLE_CHECKOUT_SIGNING_SECRET`,
`PADDLE_PRO_MONTHLY_PRICE_ID`, and `PADDLE_PRO_YEARLY_PRICE_ID` as Supabase
function secrets. Configure a Paddle notification destination pointing to
`https://<project-ref>.supabase.co/functions/v1/paddle-webhook` and subscribe
to `subscription.created`, `subscription.updated`, `subscription.activated`,
`subscription.resumed`, `subscription.paused`, `subscription.canceled`, and
`subscription.past_due`. Apply the Paddle billing migration before enabling
live checkout. Only signed webhook events grant or revoke web Pro access.

### Focus audio

Focus sounds are generated with `react-native-audio-api`. Native playback
requires a development build containing the native module. Validate playback,
interruption handling, and background behavior on supported devices before
release.

## Platform notes

- The distraction plan is a reminder and planning tool; it does not block
  other apps or websites.
- Local reminders are native-only. Web reminders use Web Push when configured.
- Web subscriptions use Paddle; mobile in-app purchases continue to use
  RevenueCat and the platform stores.
- The original React/Vite app remains in the sibling `Cadence` project and is
  the design and behavior reference.
