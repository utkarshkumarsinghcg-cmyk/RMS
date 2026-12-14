# Mise Mobile (Flutter)

The Mise staff app, rebuilt in Flutter. It covers the floor, the kitchen pass,
table service, draft orders, bills, payments, and shift attendance for waiters,
cashiers, and floor managers.

The existing Expo/React Native app in `apps/mobile` is left untouched. This is a
parallel Flutter implementation in `apps/mobile_flutter`.

## Run it

Flutter was not installed in the environment where this source was written, so
the app has not been compiled here. With Flutter 3.24+ installed:

```powershell
cd apps/mobile_flutter
flutter create --project-name mise_mobile --platforms android,ios .
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:5000
```

`flutter create .` only generates the platform runners (`android/`, `ios/`) and
leaves `lib/`, `pubspec.yaml`, and `analysis_options.yaml` alone.

Server address:

- Android emulator: `http://10.0.2.2:5000`
- Physical phone: your computer's LAN address, e.g. `http://192.168.1.20:5000`
- You can also change it at runtime from the sign-in screen's server icon, so a
  rebuild is not needed when the Wi-Fi address changes.

The API is expected at `/api/v1` on that host.

### Platform notes

- **Android cleartext dev server:** add `android:usesCleartextTraffic="true"` to the
  `<application>` tag in `android/app/src/main/AndroidManifest.xml` while using an
  `http://` LAN address. Use HTTPS in production.
- **iOS local server:** add an App Transport Security exception for your dev host
  in `ios/Runner/Info.plist`, or use HTTPS.
- **Selfie check-in:** `image_picker` needs `NSCameraUsageDescription` on iOS and
  the camera runtime permission on Android. The selfie is sent to the API as a
  base64 data URL, which the attendance endpoint accepts.


## What is inside

```
lib/
  main.dart                 app entry, providers, named routes
  config.dart               API defaults and brand constants
  storage.dart              shared_preferences session storage
  api_client.dart           bearer auth, branch header, token refresh
  models.dart               API models (session, tables, menu, orders, bills, KOT)
  formatters.dart           money, dates, timers, table-number helpers
  theme.dart                Mise palette, type, Material theme
  state/
    auth_state.dart         session, branch switching, permissions, money
    cart_state.dart         draft order for the active table
  widgets/common.dart       logo, cards, pills, buttons, KPI, empty/error states
  screens/
    bootstrap_screen.dart   splash -> sign-in -> branch picker -> shell
    login_screen.dart       staff sign-in + server address
    branch_screen.dart      choose the active floor
    shell_screen.dart       bottom navigation + cart FAB
    floor_screen.dart       live floor, KPIs, pass tickets, shift entry
    table_detail_screen.dart table status, active order, start order
    menu_screen.dart        menu browser + modifier sheet
    cart_screen.dart        review and send the order
    orders_screen.dart      service ledger
    order_detail_screen.dart ticket, totals, status, checkout, cancel
    bill_screen.dart         invoice preview, settlement, payments
    notifications_screen.dart kitchen pass alerts
    shift_screen.dart       profile, branch switch, selfie check-in, sign out
```

Data is read directly from the existing Mise API. The app polls where the
backend does not push (floor every 30s, pass every 15s, orders every 25s) and
refreshes after writes.

## Design language

Mise keeps one visual system across web and mobile:

- Paper `#FBF9F3`, ink `#16211C`, bottle `#13251F`, bone `#F2EFE6`
- Saffron `#C6861F` for live/attention, oxblood `#7C2A2E` for bills and problems
- Sage `#5C7250` for free/ready/paid
- Fraunces-style editorial serif for headlines, table numbers, and money
- Hairline borders, 10–14px radii, no decorative gradient washes
- A 3×3 dot mark with one saffron ring for the live order

Typography falls back to the platform serif and monospace families. To match the
web app exactly, add the Fraunces, Familjen Grotesk, and Spline Sans Mono font
files under `assets/fonts/` and declare them in `pubspec.yaml`.
