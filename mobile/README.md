# Loopify mobile

Loopify uses React Native Community CLI, TypeScript, React Navigation and Yarn 4. Android and iOS share the [Spring Boot API](../docs/api-documentation.md) with the website. Browse, search, filter, register, log in and manage favourites and your cart. Use the website for password reset links, selling, chat and checkout.

## Android phone over USB

1. Start [MySQL and Spring Boot](../docs/local-setup.md) on port 8082.
2. Install Node.js 22.11 or newer, Yarn 4, a JDK and [Android Studio](https://developer.android.com/studio). In SDK Manager install Android SDK Platform 37, Build-Tools 37.0.0, Platform-Tools, NDK 27.1.12297006 and CMake. Set `ANDROID_HOME` to the SDK directory and add its `platform-tools` directory to PATH. Reopen your terminal.
3. Enable Developer options and USB debugging on your phone. Use a USB data cable, unlock the phone and approve your computer. Run `adb devices` and check that the device is listed as `device`.
4. From `mobile/`, start Metro in one terminal.

```sh
yarn install --immutable
yarn start
```

5. From `mobile/` in another terminal, forward Metro and the backend to the phone, then install the debug app.

```sh
adb reverse tcp:8081 tcp:8081
adb reverse tcp:8082 tcp:8082
yarn android
```

Keep Metro and Spring Boot running while developing. Repeat the forwarding commands after reconnecting the phone. If you have several devices attached, select the intended device before forwarding ports. See [running on a device](https://reactnative.dev/docs/running-on-device).

## iOS

On macOS install Xcode, Ruby and Bundler. From `mobile/`, run `yarn install --immutable`, `bundle install` and `cd ios && bundle exec pod install`. Return to `mobile/` and run `yarn ios` for the simulator. For a physical device, open `ios/Loopify.xcworkspace` and configure signing in Xcode.

## API configuration

Debug builds use `http://localhost:8082/api`. The default works with USB forwarding or the iOS simulator. For a different endpoint copy [.env.example](.env.example) to `.env.local`, set `LOOPIFY_API_URL` and restart Metro with `yarn start --reset-cache`. A release build needs a reachable HTTPS URL ending in `/api` and release signing. The URL is bundled into the application. Keep database credentials, passwords and signing keys out of it.

Native sessions use React Native Keychain. The browser preview keeps tokens in memory until reload. Log in again after switching from the previous app.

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
