# Native app blocking

Capacitor wraps the existing Vite UI; no React or CSS layout is replaced. Native
blocking is isolated behind `src/lib/nativeBlocking.ts`.

## Android

The Android plugin uses two permissions:

- `PACKAGE_USAGE_STATS` / Usage Access
- Accessibility Service

The user is sent to the system permission screens from the Distraction plan.
The accessibility service detects when a selected app reaches the foreground
and returns focus to Kade. App/package mappings are in
`NativeBlockingService.java`.

Selected websites block supported Android browsers while a focus session is
active. For full per-domain blocking across every browser, the app would need
an Android VPN/local-DNS layer, which would be a separate privacy-sensitive
review and VPN service declaration.

Run:

```bash
npm run android
```

This requires a local Android SDK and builds the existing UI into the Android
wrapper.

## iOS

The iOS plugin uses:

- `FamilyControls`
- `ManagedSettings`
- `FamilyActivityPicker`

The existing entitlement file is
`ios/App/App/App.entitlements`.

Apple must approve the `com.apple.developer.family-controls` entitlement for
the Cadence bundle identifier. Until approved, the app reports that Family
Controls authorization is unavailable and the web reminder behavior remains
the fallback.

Run on macOS:

```bash
npm run ios
```

Open the signing settings for the `App` target and select the team capable of
using the approved Family Controls entitlement. Do not replace or redesign the
existing Xcode app UI; the wrapper only adds native blocking sources.

## Constraint solutions

- **Xcode design:** no Xcode storyboard or React layout was replaced. The native
  Swift file is an app-extension-style integration for permission and app
  selection only.
- **Android permission denial:** the plugin reports exactly which permission is
  missing and routes the user back to system settings.
- **iOS entitlement approval:** authorization is checked at runtime. Denied,
  missing, or unapproved builds remain safe and use the in-app reminder flow.
- **Web fallback:** browser builds keep the existing distraction-plan nudge
  behavior and never claim OS-level blocking.
