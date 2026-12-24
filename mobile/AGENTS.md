# Loopify mobile

This application uses React Native Community CLI. Prioritize mobile-first patterns, performance and cross-platform compatibility. Follow the repository guidance for screen approvals and branding.

Check the installed React Native version in package.json and consult the matching official React Native and library documentation before changing platform APIs.

Use Yarn 4 from mobile/. Keep android/ and ios/ under version control. Apply native configuration in the corresponding platform project. Keep local SDK paths, signing keys and credentials out of Git.

Use React Navigation for navigation. Keep route types in src/navigation.ts, screens in src/screens/ and reusable components in src/components/. Keep the public API base URL configurable. Use native Keychain storage for refresh tokens and preserve the browser preview's in-memory session.

Run yarn lint and yarn typecheck before declaring work complete. Use yarn start for Metro, yarn android or yarn ios for a native build, and yarn web for browser testing. Follow README.md for USB debugging, CocoaPods and the isolated Playwright test.
