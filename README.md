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

## Environment variables

| Variable | Used for |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Public Supabase anon key; protect data with the existing RLS policies |
| `EXPO_PUBLIC_VAPID_PUBLIC_KEY` | Browser Web Push subscription key |
| `EXPO_PUBLIC_REVENUECAT_WEB_API_KEY` | RevenueCat Web Billing |
| `EXPO_PUBLIC_REVENUECAT_IOS_API_KEY` | RevenueCat iOS SDK |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY` | RevenueCat Android SDK |

`EXPO_PUBLIC_*` values are embedded in client builds and must not contain
private credentials. Keep the VAPID private key, Supabase service-role key,
and RevenueCat webhook authorization in Supabase Edge Function secrets only.
`.env` files are ignored; commit only `.env.example`.

## Backend and integrations

### Supabase

Apply the migrations in the original Cadence repository's
`../Cadence/supabase/migrations` directory to the Supabase project. They define
the app tables, RLS policies, leaderboard RPC, push-subscription storage, and
RevenueCat webhook handling. Keep the backend migrations and Edge Functions
deployed in step with the client.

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

Configure the `pro` entitlement and matching platform products and offering in
RevenueCat. Web checkout uses RevenueCat's hosted paywall; iOS and Android
purchase and restore flows use the native SDK and require development or
production builds. Configure the RevenueCat webhook and its authorization
secret on the Supabase backend so Pro access remains server-authoritative.
Purchases cannot be tested until public SDK keys, store products, and the
RevenueCat offering are configured.

### Focus audio

Focus sounds are generated with `react-native-audio-api`. Native playback
requires a development build containing the native module. Validate playback,
interruption handling, and background behavior on supported devices before
release.

## Platform notes

- The distraction plan is a reminder and planning tool; it does not block
  other apps or websites.
- Local reminders are native-only. Web reminders use Web Push when configured.
- The original React/Vite app remains in the sibling `Cadence` project and is
  the design and behavior reference.
