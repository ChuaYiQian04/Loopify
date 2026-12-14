# Project inspection â€” 13 December 2026

## Current state

Loopify is an existing monorepo with `web/`, `mobile/` and `backend/`. Before design work Git was clean, with one commit, `fc5cd56` (Initial Commit). No root README, root gitignore, database directory, ERD or business documentation existed. Application READMEs describe the Vite and Expo templates; backend HELP.md is generated setup guidance. No recoverable prior database schema was found.

The web app is the Vite counter template. Mobile has Expo's example Home/Explore routes, theme helpers and tabs. Backend contains its Spring Boot entry point and context-loading test, with no entities, controllers, services or repositories. Authentication, checkout, messaging and other marketplace functionality have not been implemented. Existing dependencies being present does not prove application services are configured or running.

The asset inventory contains Vite/React graphics and Expo template icons, splash images and tab graphics. No identifiable approved Loopify logo or design specification was found. All existing assets are preserved; this task introduces no UI or branding changes. The confirmed primary brand colour #285943 appears in the database diagram's user module and title.

## Configuration findings

| Component | Finding |
|---|---|
| Web | TypeScript strict checks; React Vite plugin; API example points to localhost:8081/api; Vite's default development port is 5173. Tailwind dependency exists, but vite.config.ts currently configures only the React plugin. |
| Mobile | Expo Router entry point, typed routes and React Compiler experiment; Secure Store plugin; platform-specific tabs. API example points to a private LAN backend host on port 8081. Physical devices need the developer machine's reachable LAN IP; Android emulator commonly uses its host alias. Do not hardcode the example LAN address in shared API code. |
| Metro | Package scripts do not explicitly choose 8082; start later with an explicit port to avoid backend/Metro conflict. No start command was run in this design phase. |
| Backend | server.port is 8081; JDBC points at localhost:3306/loopify. JPA open-in-view is disabled; SQL logging is enabled; ddl-auto is update. Configuration is tracked; username and password already reference environment variables. Credential values were inspected only through redaction/placeholder classification and are never reproduced here. |
| Java / Gradle | Java toolchain target 21; wrapper distribution 9.9.4 with corresponding local .gradle directory. This establishes project configuration, not the currently selected JAVA_HOME runtime. |
| Spring | Boot plugin 4.2.0; dependency-management plugin 1.1.7; group com.loopify, Java source package backend. Preserve existing package until a separate refactor is requested. |
| Dependencies | Backend declares JPA, Security, Validation, WebMVC, Lombok, DevTools, MySQL Connector/J and matching starter tests/JUnit launcher. Their transitive resolved versions were not queried; no Gradle build or dependency downloads were needed for documentation. |
| Planned dependencies | No Flyway, JWT implementation or WebSocket starter currently declared. Add in the relevant implementation phase, using the actual Boot compatibility requirements then. |
| MySQL | Connection target is configured, but local server version, running state, engine defaults and actual schema contents were not queried. utf8mb4 and enforced CHECK support must be verified before migrations. |

Database credentials already follow the handover's environment-variable policy. Continue that practice for future JWT secrets and example files. No credential values are included in this report, and no runtime configuration was modified. Use Hibernate validation only after explicit Flyway migrations exist.

## Local dependency inventory

The following appendix records every declared web/mobile dependency and its actual version read from the installed node_modules package metadata. It is a filesystem inspection, not an npm reinstall or a claim about current registry versions. Node used for artifact generation is 26.15.0.

<!-- DEPENDENCY INVENTORY -->

| Application | Package | Declared | Installed |
|---|---|---|---|
| web | @tailwindcss/vite | ^4.3.5 | 4.3.5 |
| web | axios | ^1.22.0 | 1.22.0 |
| web | react | ^19.3.1 | 19.3.1 |
| web | react-dom | ^19.3.1 | 19.3.1 |
| web | react-router-dom | ^7.18.7 | 7.18.7 |
| web | tailwindcss | ^4.3.5 | 4.3.5 |
| web | @eslint/js | ^10.0.1 | 10.0.1 |
| web | @types/node | ^26.6.6 | 26.6.12 |
| web | @types/react | ^19.3.0 | 19.3.3 |
| web | @types/react-dom | ^19.3.0 | 19.3.0 |
| web | @vitejs/devtools | ^0.8.3 | 0.8.3 |
| web | @vitejs/devtools-rolldown | ^0.8.3 | 0.8.3 |
| web | @vitejs/devtools-vite | ^0.8.3 | 0.8.3 |
| web | @vitejs/plugin-react | ^6.3.0 | 6.3.1 |
| web | eslint | ^10.15.0 | 10.17.0 |
| web | eslint-plugin-react-hooks | ^7.1.1 | 7.1.1 |
| web | eslint-plugin-react-refresh | ^0.5.8 | 0.5.8 |
| web | globals | ^17.14.0 | 17.15.0 |
| web | typescript | ~6.0.3 | 6.0.3 |
| web | typescript-eslint | ^8.73.0 | 8.75.0 |
| web | vite | ^8.4.0 | 8.4.2 |
| mobile | @expo/ui | ~58.1.2 | 58.1.2 |
| mobile | axios | ^1.22.0 | 1.22.0 |
| mobile | expo | ~58.1.3 | 58.1.3 |
| mobile | expo-constants | ~58.0.16 | 58.0.16 |
| mobile | expo-device | ~58.0.5 | 58.0.5 |
| mobile | expo-font | ~58.0.12 | 58.0.12 |
| mobile | expo-glass-effect | ~58.0.6 | 58.0.6 |
| mobile | expo-image | ~58.0.19 | 58.0.19 |
| mobile | expo-linking | ~58.0.17 | 58.0.17 |
| mobile | expo-router | ~58.1.0 | 58.1.0 |
| mobile | expo-secure-store | ~58.0.4 | 58.0.4 |
| mobile | expo-splash-screen | ~58.0.15 | 58.0.15 |
| mobile | expo-status-bar | ~58.0.6 | 58.0.6 |
| mobile | expo-symbols | ~58.0.5 | 58.0.5 |
| mobile | expo-system-ui | ~58.0.7 | 58.0.7 |
| mobile | expo-web-browser | ~58.1.0 | 58.1.0 |
| mobile | react | 19.3.0 | 19.3.0 |
| mobile | react-dom | 19.3.0 | 19.3.0 |
| mobile | react-native | 0.88.2 | 0.88.2 |
| mobile | react-native-gesture-handler | ~3.3.0 | 3.3.0 |
| mobile | react-native-reanimated | 4.7.1 | 4.7.1 |
| mobile | react-native-safe-area-context | ~5.11.1 | 5.11.1 |
| mobile | react-native-screens | ~4.31.0 | 4.31.0 |
| mobile | react-native-web | ~0.21.4 | 0.21.4 |
| mobile | react-native-worklets | 0.13.0 | 0.13.0 |
| mobile | @types/react | ~19.3.0 | 19.3.3 |
| mobile | typescript | ~6.0.3 | 6.0.3 |
