# Loopify mobile

Loopify uses React Native Community CLI, TypeScript, React Navigation and Yarn 4. Android and iOS share the [Spring Boot API](../docs/api-documentation.md) with the website. Browse listings, register, log in and manage favourites and your cart. Under **Account**, edit your profile, choose a photo and manage saved delivery addresses. Tap **Sell** on Home to create a listing with up to six photos. Open **Account > My listings** to manage drafts, publish, edit, pause or delete listings. Reserved and sold items are read-only. Use **Message seller** on a listing or **Account > Messages** to chat, negotiate offers and add an agreed price to your cart. Active sessions subscribe to private chat and notification updates over STOMP. Open chats also refresh every five seconds. **Account > Notifications** links to messages and orders. Background push requires a separate provider setup. In **Cart > Checkout**, select items and choose courier delivery or free self-pickup per seller. Each seller gets a separate order and simulated payment. Under **Account > My orders**, sellers can enter courier tracking details or mark an order ready for pickup in **Sales**. Buyers can check tracking and confirm receipt or collection in **Purchases**. Before dispatch or pickup readiness, buyers can open **Payment details** to simulate a full refund. After completion, each participant can review the other once. Open a listing to see the seller's profile, active listings and recent reviews. Paste the emailed reset link under **Log in > Use reset link**. Account settings include password changes, blocked members, reports and account deletion. Deletion requires identity confirmation and no unfinished orders. Transaction and moderation records remain.

## Android phone over USB

### Once per Windows PC

1. Follow the [local setup guide](../docs/local-setup.md) to install Git, JDK 21, Node.js 22.12 or newer and Yarn 4, clone Loopify, and configure MySQL and the backend credentials.
2. Install [Android Studio](https://developer.android.com/studio). From the welcome screen select **More Actions → SDK Manager**, or use **Tools → SDK Manager** in an open project. Copy the **Android SDK Location** shown at the top.
3. Under **SDK Platforms**, select Android SDK Platform 37. Under **SDK Tools**, enable **Show Package Details** and select the packages below. Click **Apply**, review the licences and finish installation.

   | SDK tool | Version |
   | --- | --- |
   | Android SDK Platform-Tools (includes ADB) | Latest stable |
   | Android SDK Command-line Tools | Latest |
   | Android SDK Build-Tools | 37.0.0 |
   | NDK (Side by side) | 27.1.12297006 |
   | CMake | 3.22.1 |

4. Search Windows for **Edit environment variables for your account**. Under **User variables**, set `ANDROID_HOME` to the SDK location you copied, usually `C:\Users\<username>\AppData\Local\Android\Sdk`. Edit `Path` and add `%ANDROID_HOME%\platform-tools` as a new entry.
5. Restart VS Code and any open terminals. Verify the settings in a fresh PowerShell window.

```powershell
$env:ANDROID_HOME
adb version
java -version
node --version
```

### Once per clone

From the repository root, install the mobile dependencies before opening `mobile/android` in Android Studio.

```sh
cd mobile
yarn install --immutable
```

The repository includes the native projects. Android Studio generates its own `.idea/` settings. If Gradle reports `SDK location not found`, check `ANDROID_HOME` or create `mobile/android/local.properties` with your SDK path. Replace `<username>` with your Windows username and use forward slashes.

```properties
sdk.dir=C:/Users/<username>/AppData/Local/Android/Sdk
```

### Connect the phone and run Loopify

1. Enable **Developer options** on the phone by tapping **Build number** seven times. Turn on **USB debugging**, connect a USB data cable and unlock the phone. Approve the debugging prompt on each new PC.
2. Run `adb devices`. The phone should appear as `device`. If it shows `unauthorized`, unlock the phone and approve the prompt.
3. Start MySQL, then run [Spring Boot](../docs/local-setup.md) on port 8082. In a separate terminal from `mobile/`, start Metro.

```sh
yarn start
```

4. In another terminal from `mobile/`, forward Metro and the backend to the phone, then install the debug app.

```sh
adb reverse tcp:8081 tcp:8081
adb reverse tcp:8082 tcp:8082
yarn android
```

Keep Metro and Spring Boot running while developing. After reconnecting the phone, repeat both `adb reverse` commands and reopen Loopify. Run `yarn android` again after changing native code or dependencies. If you have several devices attached, select the intended device before forwarding ports. See [running on a device](https://reactnative.dev/docs/running-on-device).

## iOS

On macOS install Xcode, Ruby and Bundler. From `mobile/`, run `yarn install --immutable`, `bundle install` and `cd ios && bundle exec pod install`. Return to `mobile/` and run `yarn ios` for the simulator. For a physical device, open `ios/Loopify.xcworkspace` and configure signing in Xcode.

## API configuration

Debug builds use `http://localhost:8082/api`. The default works with USB forwarding or the iOS simulator. For a different endpoint copy [.env.example](.env.example) to `.env.local`, set `LOOPIFY_API_URL` and restart Metro with `yarn start --reset-cache`. A release build needs a reachable HTTPS URL ending in `/api` and release signing. The URL is bundled into the application. Keep database credentials, passwords and signing keys out of it.

Native sessions use React Native Keychain. The browser preview keeps tokens in memory until reload. Log in again after switching from the previous app.

## Google sign-in

Email accounts work without Google. To enable native sign-in, use the same Google Cloud project as the [website](../docs/local-setup.md). In `backend/config/application-local.properties`, keep `GOOGLE_CLIENT_ID` set to the web client ID. The backend checks Google ID tokens against this audience. No client secret belongs in the app.

### Android

1. From `mobile/android`, run `.\gradlew.bat :app:signingReport` on Windows or `sh gradlew :app:signingReport` on macOS. Find the SHA-1 fingerprint for the app's debug variant.
2. In [Google Cloud](https://console.cloud.google.com/auth/clients), create an Android OAuth client for package `com.loopify.app` with that SHA-1. Each signing certificate needs its own registration.
3. Set `GOOGLE_ANDROID_CLIENT_ID` to the Android client ID in the local backend file. Use the signing certificate for your distribution channel when configuring release builds.

### iOS

1. Create an iOS OAuth client for bundle ID `com.loopify.app` and set `GOOGLE_IOS_CLIENT_ID` in the local backend file.
2. In the Loopify target in Xcode, set the user-defined build setting `GOOGLE_REVERSED_CLIENT_ID` to the reversed iOS client ID supplied by Google. Keep the setting in a local build configuration. The app uses it as its callback URL scheme.
3. Run `bundle exec pod install` from `mobile/ios` and rebuild the app.

Restart the backend after changing IDs. Rebuild the native app when upgrading from a version without Google sign-in or photo selection. Open **Log in** or **Create account** to use Google. The browser preview uses email login only.

## Checks

```sh
yarn lint
yarn typecheck
yarn web
```

The Vite preview runs on `http://localhost:4173`. For the Playwright test, install the [web test dependencies and Chromium](../docs/local-setup.md) and keep the preview running with the default API URL. Run the following from `backend/` in PowerShell. The test uses an isolated MySQL schema and a random Spring Boot port.

```powershell
$env:LOOPIFY_MOBILE_BROWSER='true'
.\gradlew.bat test --tests "*MobileBrowserTests" --rerun-tasks
Remove-Item Env:LOOPIFY_MOBILE_BROWSER
```

For an installed Chrome browser set `$env:BROWSER_CHANNEL='chrome'` before running Gradle. On a phone also verify keyboard handling, safe areas, login persistence after restarting and logout.
