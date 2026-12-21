# Loopify

**Keep good things going. Buy. Sell. Reuse. Repeat.**

Loopify is a cross-platform consumer-to-consumer marketplace for buying and selling preloved items. It aims to make secondhand shopping accessible while encouraging reuse and giving useful products another life.

This personal portfolio project explores full-stack development through a React website, a React Native mobile application and a shared Spring Boot REST API backed by MySQL. Prices use Malaysian ringgit (MYR). Payments and full refunds are simulated for demonstration purposes.

## Project status

**In development.** The backend includes Flyway migrations and a [registration and authentication API](backend/src/main/java/backend/auth/controller/AuthController.java). The React website includes live authentication, marketplace search, selling, an administrator dashboard, favourites, viewing history, private chat and price negotiation backed by MySQL. The mobile application is scaffolded.

| Phase | Status |
|---|---|
| Project and local environment setup | Completed |
| Relational database design and ERD | Design documented; structural checks pass |
| Flyway migrations, role seed and database integration tests | Implemented and validated locally |
| Backend entities | User, Role, UserRole and RefreshToken |
| Registration, login, refresh, logout and current user | Implemented in the backend |
| Marketplace APIs | Browsing, categories, seller listings, photos, favourites and history |
| Customer website | Home, Explore, favourites, recently viewed, registration, login, profile editing, address book, Sell and My listings |
| Native mobile screens | Planned |
| Buyer and seller conversations | Live messages, read receipts, blocking and price negotiation on the web |
| Cart and checkout | Web cart, seller orders, reservations, cancellation and automatic expiry |
| Payment simulation | Card, online banking and wallet attempts, receipts and full refunds |
| Order management | Purchases, sales, courier tracking, self-pickup and buyer confirmation |
| Reviews and ratings | Buyers and sellers can rate completed orders and view public feedback |
| In-app notifications | Private live alerts, unread counts, read controls and links to the related activity |
| Reports and blocking | Listing and user reports, status updates, blocked accounts and administrator decisions |
| Discovery and help | Shareable listings and seller profiles, category suggestions on item pages, most-viewed sorting, recent searches and a searchable Help Centre |
| Web administration | Live statistics, account and listing moderation, transactions, category and report management, audit history |

## Marketplace roadmap

- **Accounts:** one account for both buying and selling, profiles, delivery addresses and separate administrator permissions.
- **Marketplace:** categories, search and filters, multiple listing images, favourites and recently viewed items.
- **Selling and negotiation:** listing management, offers, counteroffers and negotiation history.
- **Purchasing:** multi-seller carts, checkout reservations, separate orders per seller and simulated payment attempts.
- **Fulfilment:** courier delivery, self-pickup, order tracking and transaction history.
- **Community and moderation:** buyer–seller messaging, notifications, transaction-based reviews, reports, blocking and a web-only administrator dashboard.

### Website notes

- Open **Help** for buying, selling, pickup, courier delivery and simulated refund guides.
- Listing and seller links use `/?listing=<id>` and `/?seller=<id>`. Only public listings are available. Profiles show counts for active and sold items without publishing private order details.
- Most viewed counts recorded views from signed-in shoppers, excluding the seller. Repeat views within a minute do not increment the count.
- Search suggestions use current results and up to five submitted searches per account or guest in the current browser tab. Focus an empty search field and choose **Clear history** to remove them.

## Technology stack

| Area | Technologies |
|---|---|
| Website | React, TypeScript, Vite, React Router, Axios, Tailwind CSS |
| Mobile | React Native, Expo, Expo Router, TypeScript, Axios |
| Backend | Java 21, Spring Boot, Gradle, Spring Web MVC, Spring Data JPA, Hibernate, Spring Security, JWT, Jakarta Validation, Flyway |
| Database | MySQL, InnoDB, utf8mb4 |
| Live updates | Spring WebSocket and STOMP |
| Development tools | Git, VS Code, DBeaver, Draw.io |

Both clients communicate independently with the same backend. Controllers will accept and return DTOs, services will handle business rules, and repositories will access MySQL. Clients do not connect directly to the database.

## Database design

The database schema contains **26 tables, 246 columns and 45 foreign-key relationships**. It covers accounts and authorization, listings, offers, carts, orders, payments, fulfilment, messaging, reviews, notifications and moderation.

Key decisions include:

- Each listing represents one unique item.
- Buying and selling use the same user account; administrator access is assigned separately.
- A multi-seller checkout creates one order per seller, with independent simulated payments and fulfilment.
- Accepted offers remain valid for 24 hours without reserving the item. Checkout creates a 15-minute reservation.
- Orders preserve purchase prices, listing details and delivery information as historical snapshots.
- Checkout locks listings to prevent competing reservations. Each order can have multiple attempts and at most one successful payment.

Read the [database design and complete data dictionary](docs/database-design.md), or open the [editable ERD](docs/diagrams/erd.drawio) with Draw.io or VS Code's Draw.io Integration extension. The diagram includes a complete master ERD and eight focused module pages. The [database setup guide](database/README.md) explains migrations and maintenance commands. The implementation includes 80 enforced CHECK constraints and a separate Flyway history table.

## Repository structure

```text
Loopify/
├── web/                         # React website
├── mobile/                      # Expo / React Native application
├── backend/                     # Spring Boot application
├── database/                    # Database setup and migration guide
├── docs/
│   ├── diagrams/erd.drawio       # Editable database diagram
│   ├── database-design.md       # Schema, constraints and workflow decisions
│   └── ui-ux-design.md          # Interface guidelines
└── README.md
```

## Local development

Install Node.js, JDK 21 and MySQL. The backend includes a Gradle wrapper. The web and mobile apps each pin Yarn 4.19.0 and use separate `yarn.lock` files with the `node_modules` linker.

If Yarn is missing, install Corepack once and enable Yarn. Skip the first command if you already have Corepack.

```shell
npm install --global corepack
corepack enable yarn
```

Run Yarn inside `web/` or `mobile/`. On Windows, use `npm.cmd`, `corepack.cmd` and `yarn.cmd` if PowerShell blocks script launchers. Commit the relevant lockfile when dependencies change.

| Service | Development address |
|---|---|
| Website | http://localhost:5173 |
| Backend | http://localhost:8082 |
| Expo Metro | Port 8083 |
| MySQL | localhost:3306, database `loopify` |

Use a separate terminal for each application, starting from the repository root.

**Website**

```shell
cd web
yarn install --immutable
yarn dev
```

**Mobile**

```shell
cd mobile
yarn install --immutable
yarn start --port 8083
```

Use a reachable development-machine address for the mobile API connection when running on a physical device or emulator. The example configuration files are [web/.env.example](web/.env.example) and [mobile/.env.example](mobile/.env.example); their values document the intended API endpoints. Use matching hostnames for the website and backend so browser sessions work. See the [UI guidelines](docs/ui-ux-design.md).

### Profiles and delivery addresses

Open **My account** and select **Edit profile** to change your display name, photo, bio or private phone number. Buyers can select **View seller profile** on a listing to see the public name, photo, bio and available items. Email, phone number and addresses stay private.

Select **Addresses** to add, edit or delete a delivery address. Malaysian postcodes use five digits and keep leading zeros. Saving an address does not place an order. Saved addresses are available at checkout.

The [profile API](backend/src/main/java/backend/user/controller/ProfileController.java) accepts a multipart PUT to `/api/users/me` with a JSON `profile` part and an optional JPEG or PNG `avatar` part. Send the version returned by GET. The [address API](backend/src/main/java/backend/user/controller/AddressController.java) supports GET and POST at `/api/users/me/addresses`. Use the address ID for PUT and DELETE. Include the last returned `updatedAt` in the PUT body or DELETE query to prevent overwriting newer changes.

### Marketplace data

Start the backend and website together. Flyway V3 adds six top-level categories and six subcategories on a fresh database. Home stays empty until a seller publishes a listing. Search, filters and pagination use GET /api/listings.

Sign in and select **Sell**. Enter the item details, price and location, then select courier delivery, self-pickup or both. Save a draft without photos or add a cover photo and publish. **My listings** lets owners edit, pause, republish and remove their items. The category is fixed after publication. Reserved and sold items are read-only.

Upload up to six JPEG or PNG photos per listing, up to 5 MB and 25 megapixels each. The first photo is the cover. The server writes re-encoded JPEGs to ./uploads relative to its working directory. Set LOOPIFY_MEDIA_DIR to an absolute persistent directory outside the public web root for deployments. Back up the files together with MySQL. The default /api/media endpoint checks visibility and ownership. Removed listings retain their files. Home shows collections when at least two categories have photos.

**Administration → Categories** is available to accounts with the ADMIN role. Administrators can create top-level categories and subcategories, rename them and toggle their visibility. Disabling a parent also hides its descendants and their listings. No administrator account is created automatically.

Signed-in favourites and recent views are stored per account in MySQL. Guests can browse and keep their last 50 views in the current tab. Signing in keeps guest history separate.

### Messages and offers

Sign in as a buyer, open another seller's active listing and select **Chat with seller**. Send a message or make an offer. The seller can reply from **Messages** on desktop or **Inbox** on a narrow screen. Blocking someone stops new messages and offers across your conversations with them. Both people can still read the history.

Each offer or counteroffer gives the recipient 24 hours to accept, reject or counter. The proposer can withdraw a pending offer. Acceptance starts a fresh 24-hour window for the agreed price. The listing remains available to other buyers.

The website opens a thread with POST `/api/listings/{id}/conversation` and loads the inbox with GET `/api/conversations`. The thread endpoint `/api/conversations/{id}` returns the latest 50 events and accepts a `before` timestamp for older history. Messages and offers are saved through HTTP. The client connects to `/api/ws` with a bearer token in the STOMP CONNECT frame and subscribes to `/user/queue/inbox` for private updates.

### Cart and checkout

Sign in and choose **Add to cart** on another seller's listing. Use the cart icon in the header to return later. Select the items you want and choose **Checkout**. Each seller gets one order and one delivery method. For courier delivery, choose a saved address. Only the highest courier fee among the selected items from that seller applies. Self-pickup is free and requires an agreed meeting point. If a seller's items have no shared delivery method, check them out separately.

Review the prices and delivery fees before placing orders. Checkout applies valid agreed prices, checks current availability and reserves all selected items together for 15 minutes. It leaves unselected items in the cart. **My orders** shows the individual totals, delivery details and deadlines. Cancelling an unpaid order releases its items. Expiry releases them automatically. Neither restores an agreed price used at checkout.

The [purchase API](backend/src/main/java/backend/purchase/controller/PurchaseController.java) supports GET `/api/cart`, PUT and DELETE `/api/cart/{listing}`, POST `/api/checkout`, GET `/api/orders` and POST `/api/orders/{id}/cancel`. Retry the same checkout with the same UUID to retrieve the original orders.

### Simulated payments

Open **My orders** and select **Pay now** on one seller order. Choose Card, Online banking or Wallet. **Simulate decline** records a failed attempt. Retry with any method before the original deadline. **Simulate payment** marks the order paid, marks its listings sold and creates a delivery in preparation. This demo never collects payment credentials or transfers funds.

Open **Payment details** to see payment references and attempts. Before fulfilment begins, **Cancel and refund** cancels preparation and lets you simulate a full refund or its failure. A failed refund remains pending for retry through **Review refund**. Refunded items stay sold.

The [payment API](backend/src/main/java/backend/payment/controller/PaymentController.java) is scoped to the signed-in buyer at `/api/orders/{id}/payments`. GET lists attempts. POST starts an attempt with a UUID `key` and a `method` of `SIMULATED_CARD`, `SIMULATED_BANK` or `SIMULATED_WALLET`. Reuse the key for a network retry and use a new key after a decline. POST `/{reference}/result` with an `outcome` of `SUCCEEDED` or `FAILED`. POST `/{reference}/refund` starts cancellation and POST `/{reference}/refund/result` accepts the same outcome choices. These buyer-controlled outcomes are for local simulation only.

### Orders and fulfilment

Open **My orders** and switch between **Purchases** and **Sales**. Sellers see orders after payment. To try the entire flow locally, sign in using separate browser profiles for the buyer and seller. Switch back to the orders tab or select **Refresh orders** to see the latest changes.

- For courier orders, the seller selects **Ship order** and enters the courier name and tracking number. The buyer can view both and select **Confirm receipt** once every item arrives. Tracking details are entered manually. Loopify does not contact a carrier.
- For self-pickup, the seller selects **Mark ready for pickup**. The buyer selects **Confirm collection** after receiving the items at the agreed location.
- Both participants can expand **Order timeline**. Dispatch or pickup readiness closes the refund window. Only the buyer can complete the order. Delivery addresses, pickup locations and recipient contact details are hidden from the seller after completion or cancellation.

The [fulfilment API](backend/src/main/java/backend/fulfilment/controller/FulfilmentController.java) provides GET `/api/orders/sales` for the seller. Use POST `/api/orders/{id}/ship` with `courier` and `tracking`, or POST `/api/orders/{id}/ready` for pickup. The buyer uses GET `/api/orders` and POST `/api/orders/{id}/confirm` for either delivery method.

### Reviews and ratings

After the buyer confirms delivery or collection, open **My orders**. Choose **Review seller** in Purchases or **Review buyer** in Sales. Each participant can submit one final rating of 1–5 stars per completed order and an optional comment of up to 2,000 characters. The form shows what will be public before submission.

Expand the rating on a listing, seller profile or your own profile to read the ten most recent visible reviews. The average includes all visible ratings across purchases and sales. Hidden reviews remain submitted and do not affect the average.

The [review API](backend/src/main/java/backend/review/controller/ReviewController.java) accepts an authenticated POST to `/api/orders/{id}/reviews` with `rating` and optional `comment`. The server determines both participants from the signed-in account and the order. Public GET `/api/reviews/{userId}` returns the count, average and recent feedback without order identifiers or contact fields.

### Notifications

Sign in and open the bell in the web header. Select a notification to read it and open the corresponding conversation, purchase, sale or listing manager. Use the checkmark to mark a single notification as read without leaving the page. **Mark all as read** includes older pages. Notification read status is independent of message receipts.

Alerts cover new messages, offer changes, order reservations and expiry, simulated payments and refunds, delivery, reviews and administrator changes to category visibility. Sellers receive new order alerts after payment. A message notification omits the private message text.

The [notification API](backend/src/main/java/backend/notification/controller/NotificationController.java) uses the signed-in account for every request.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/notifications` | Fetch 20 recent alerts and the total unread count. Pass the last ID as `before` for older alerts. |
| GET | `/api/notifications/unread` | Fetch the unread count for the bell. |
| POST | `/api/notifications/{id}/read` | Mark one alert as read. |
| POST | `/api/notifications/read-all` | Mark all alerts for the current account as read. |

The server saves each alert with the underlying change. After commit it sends a private refresh signal on `/user/queue/notifications`. The browser fetches the current data over HTTP and checks again on reconnect, when the tab becomes visible and every 30 seconds while visible. This phase covers in-app alerts only.

### Reports and moderation

Signed-in users can select **Report listing** in listing details or **Report user** on a seller profile or in a conversation. Choose a reason and describe what happened. **My account → Reports and blocks** shows your submissions, their status and the people you blocked. Select **Unblock** there or in the conversation. Blocking stops new messages, offers and checkout between the two accounts. Existing orders and reporting stay available.

Administrators can open **Administration → Reports**. Select **Start review** to claim a report. Only the assigned moderator can close it. A moderator can dismiss it, resolve it, hide a reported listing or warn a reported user. The reporter gets status notifications. The decision note stays private to moderators. Each transition writes an audit record without the report text or the decision note.

The [report API](backend/src/main/java/backend/moderation/controller/ReportController.java) accepts POST `/api/reports` with one of `userId` or `listingId`, plus `reason` and `details`. GET `/api/reports` lists the current user's submissions. GET `/api/admin/reports` lists cases the moderator can view. POST `/api/admin/reports/{id}/decision` takes the current version, action and a note for final decisions. Each reporter can have one pending report per target. Administrators cannot review reports they submitted or reports about themselves or their own listings.

### Administrator dashboard

Sign in to the website with an account that has the `ADMIN` role and open **Administration**. The backend checks the role on every administration request. Registration creates ordinary members only.

- **Overview** shows current account, listing, report and refund counts. Switch between 7 and 30 days to see orders grouped by their creation date in Malaysia. The paid amount sums orders currently paid, fulfilling or completed. It excludes cancelled, expired, unpaid and refunded orders, including pending refunds.
- **Users** lets administrators suspend or reactivate ordinary members. Suspension revokes their sessions. Reactivation requires a fresh login. Administrator accounts are protected from suspension in this tool.
- **Listings** lets moderators inspect, hide and restore other sellers’ listings. Restoring moderation visibility still respects the seller, category and listing status.
- **Orders** and **Payments** provide read-only monitoring of sales, payment attempts and refunds. The tables omit addresses, phone numbers and authentication data.
- **Audit log** lists administrator actions on accounts, listings, categories and reports. The server records each change in the same database transaction. Account and listing actions require a reason and a matching record version.

The [admin API](backend/src/main/java/backend/admin/controller/AdminController.java) exposes GET `/api/admin/overview?days=7` and GET `/api/admin/records/{section}`. The record endpoints support `q`, `status` and zero-based `page` with 20 records per page. POST `/api/admin/users/{id}` or `/api/admin/listings/{id}` with `action`, `reason` and `version` for moderation.

### Verification

From `web/`, run `yarn lint` and `yarn build`. Install Chromium once with `yarn playwright install chromium`, then run `yarn playwright test`. From `mobile/`, run `yarn lint` and `yarn tsc --noEmit`. The default browser tests simulate API responses. The backend tests use temporary MySQL schemas.

To test live chat, negotiated checkout, payment retries, refunds and both fulfilment methods with two browser sessions, install web dependencies and Playwright Chromium, then run the following from `backend/` in Git Bash. The test starts Vite on port 4173 and Spring on a temporary port. Set `BROWSER_CHANNEL=msedge` to use installed Microsoft Edge instead.

```bash
LOOPIFY_CHAT_BROWSER=true ./gradlew test --tests "*ChatBrowserTests" --rerun-tasks
```

**Backend — Windows PowerShell**

Create the local `loopify` database and provide `DB_USERNAME` and `DB_PASSWORD` as environment variables. Alternatively, copy `backend/config/application-local.properties.example` to the ignored `backend/config/application-local.properties` file and enter local values. From the repository root:

```powershell
cd backend
.\gradlew.bat databaseMigrate
.\gradlew.bat bootRun
```

Flyway applies pending migrations on startup, and Hibernate uses `ddl-auto=validate`. Run `.\gradlew.bat databaseInfo` to inspect migration status, `.\gradlew.bat databaseValidate` to validate checksums, and `.\gradlew.bat build` to run database integration tests and package the backend. Tests create and remove uniquely named temporary schemas; see the database guide for required MySQL permissions. See [JWT configuration](backend/src/main/java/backend/security/JwtConfig.java) and [authentication tests](backend/src/test/java/backend/database/AuthApiTests.java) for details.

Keep database passwords, JWT secrets and other credentials out of version control. No real payment gateway or production deployment is required for the current portfolio scope.
