# Loopify mobile

The React Native CLI app shares the [Spring Boot API](../docs/api-documentation.md) with the website. Customers can use the same account on either device. Administrators sign in on the website.

[Android over USB](#android-phone-over-usb) · [iOS](#ios) · [Google sign-in](#google-sign-in) · [Browser preview](#checks)

## Finding your way around

| Screen | What you can do |
| --- | --- |
| Home | Browse recent listings, search or start selling. |
| Explore | Search and filter listings, switch layouts or tap the clock to see recently viewed items. |
| Favourites | Search, filter and sort saved items or remove them from your collection. |
| Cart | Select items and choose delivery or pickup for each seller. |
| Account | Manage listings, purchases, sales, messages, notifications, addresses and login methods. |

**Message seller** opens a private conversation about a listing. Chat and notification updates arrive while the app is open. **Account → My orders** shows simulated payments, refunds and delivery progress. After completion, each participant can leave a review.

**Recently viewed** is also available from Account. Signed-in shoppers share viewing history with the website. The app keeps up to 50 guest views and the last five searches per account or guest until the app restarts. Tap an empty search field to remove a search or clear the list.

## Local development

Start the [backend](../docs/local-setup.md#start-the-backend) on port 8082. From the repository root, install dependencies once per clone.

```sh
cd mobile
yarn install --immutable
```

Run the remaining commands from `mobile/` unless a section names another folder.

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

### Android Studio project

Open `mobile/android` in Android Studio after installing the Yarn dependencies. If Gradle reports `SDK location not found`, check `ANDROID_HOME` or create `mobile/android/local.properties` with your SDK location.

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

On macOS, install Xcode, Ruby and Bundler. Run the following from `mobile/`.

```sh
bundle install
cd ios
bundle exec pod install
cd ..
yarn ios
```

For a physical device, open `ios/Loopify.xcworkspace` and configure signing in Xcode.

## API configuration

Debug builds use `http://localhost:8082/api` with USB forwarding or the iOS simulator. To change the endpoint, copy [.env.example](.env.example) to `.env.local`, set `LOOPIFY_API_URL` and restart Metro with `yarn start --reset-cache`. This URL is bundled into the app. Database and mail credentials belong in the backend configuration.

Native sessions store refresh tokens in the device keychain. The browser preview keeps sessions in memory until reload.

## Google sign-in

Email accounts work without Google. To enable native sign-in, use the same Google Cloud project as the [website](../docs/local-setup.md). In `backend/config/application-local.properties`, keep `GOOGLE_CLIENT_ID` set to the web client ID. The backend checks Google ID tokens against this audience. No client secret belongs in the app.

### Android

1. From `mobile/android`, run `.\gradlew.bat :app:signingReport` on Windows or `sh gradlew :app:signingReport` on macOS. Find the SHA-1 fingerprint for the app's debug variant.
2. In [Google Cloud](https://console.cloud.google.com/auth/clients), create an Android OAuth client for package `com.loopify.app` with that SHA-1. Each signing certificate needs its own registration.
3. Set `GOOGLE_ANDROID_CLIENT_ID` to the Android client ID in the local backend file.

### iOS

1. Create an iOS OAuth client for bundle ID `com.loopify.app` and set `GOOGLE_IOS_CLIENT_ID` in the local backend file.
2. In the Loopify target in Xcode, set the user-defined build setting `GOOGLE_REVERSED_CLIENT_ID` to the reversed iOS client ID supplied by Google. Keep the setting in a local build configuration. The app uses it as its callback URL scheme.
3. Run `bundle exec pod install` from `mobile/ios` and rebuild the app.

Restart the backend after changing IDs. Open **Log in** or **Create account** to use Google. The browser preview uses email login only.

## Checks

Run the static checks from `mobile/`.

```sh
yarn lint
yarn typecheck
```

Start the browser preview with `yarn web` and open [localhost:4173](http://localhost:4173). For the integration test, install the [web dependencies and Chromium](../docs/local-setup.md#run-tests). Leave the preview running with the default API URL. The test uses an isolated MySQL schema and a random API port.

From `backend/` in PowerShell, run the following.

```powershell
$env:LOOPIFY_MOBILE_BROWSER='true'
.\gradlew.bat test --tests "*MobileBrowserTests" --rerun-tasks
Remove-Item Env:LOOPIFY_MOBILE_BROWSER
```

For an installed Chrome browser set `$env:BROWSER_CHANNEL='chrome'` before running Gradle. On a phone also verify keyboard handling, safe areas, login persistence after restarting and logout.

## Sharing links

Listings and seller profiles share links to the website. Set `LOOPIFY_WEB_ORIGIN` in `.env.local` to a website address reachable by the recipient. For USB testing with the default `http://localhost:5173`, start the website and run `adb reverse tcp:5173 tcp:5173`. A localhost link only works on a device connected to that server. Restart Metro with `yarn start --reset-cache` after changing the address.

## Source layout

[App.tsx](App.tsx) defines the navigation stack and tabs. [Route types](src/navigation.ts) describe the data each screen receives. [Screens](src/screens/) share [components](src/components/) and a [theme](src/components/theme.ts).

Screens and components use [feature hooks](src/hooks/) to load data, validate forms and submit changes. The hooks call [services](src/services/) that define API endpoints and request payloads. The [API client](src/api/client.ts) sends requests, attaches credentials and handles token refresh.

[TanStack Query](src/api/QueryProvider.tsx) caches server data in memory. [Shared hooks](src/hooks/useServer.ts) keep each account’s data separate and refresh stale data when a screen regains focus. The [session provider](src/session.tsx) clears the cache when the account changes or the session ends.
