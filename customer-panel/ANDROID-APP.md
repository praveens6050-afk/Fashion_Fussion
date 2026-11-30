# Fashion Fussion Android app

This Android project wraps the existing customer storefront; it does not create a second shop or database. The app opens the live customer site at `https://www.fashionfussion.in`, so catalog, login, cart, checkout, orders and Supabase remain shared with the website.

## Build on Windows

1. Install Node.js LTS and Android Studio. In Android Studio, install the Android SDK and accept the SDK licences.
2. Open PowerShell and clone this repository:
   ```powershell
   git clone https://github.com/praveens6050-afk/Fashion_Fussion.git
   cd Fashion_Fussion
   git checkout feature/android-pwa-app
   cd customer-panel
   ```
3. Install dependencies and add the Android native project:
   ```powershell
   npm install
   npx cap add android
   ```
   Run `npx cap add android` only once; it creates the native `android/` directory.
4. Open Android Studio:
   ```powershell
   npm run android:open
   ```
5. In Android Studio, wait for Gradle sync, connect an Android phone with USB debugging enabled (or create an emulator), then press **Run**.

## Build an APK

In Android Studio choose **Build → Build Bundle(s) / APK(s) → Build APK(s)**. Android Studio shows the generated APK location. For a release build, choose **Build → Generate Signed Bundle / APK** and securely keep the signing keystore and passwords.

## After website changes

The app loads the live website, so most website changes appear without rebuilding the APK. Native configuration or plugin changes require:
```powershell
npm run android:sync
npm run android:open
```

## Install the website as an app

The customer website also has a PWA manifest, app icons and an offline fallback. On Android Chrome, open `https://www.fashionfussion.in`, open the browser menu and choose **Install app** or **Add to Home screen** when offered.

## Important

- Website hosting and Supabase remain on the existing free/eligible plans; usage limits still apply.
- The Android wrapper requires an internet connection for live shopping and checkout. The service worker only provides a safe offline fallback; it deliberately does not cache checkout, account, cart or order pages.
- Never put Supabase secret/service-role keys, payment secrets or shipping-provider credentials in the Android app or browser code.
- This setup creates a locally buildable Android project. It does not publish the app to Google Play automatically.
