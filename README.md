# <img src="web/public/loopify.svg" width="36" alt=""> Loopify

Loopify is a marketplace for buying and selling preloved items in Malaysia. Members use one account to shop and sell on the web or in the mobile app. They can negotiate in private chat, arrange delivery or pickup, and review each other after the handover.

[Run locally](docs/local-setup.md) · [Mobile setup](mobile/README.md) · [API reference](docs/api-documentation.md) · [Database design](docs/database-design.md)

![Loopify marketplace homepage](docs/images/marketplace.jpg)

## How a sale works

1. **List an item.** The seller uploads photos, describes the condition, sets a price and chooses delivery options. Each listing represents one item.
2. **Find a match.** Buyers filter listings by category, location, condition or price. They can save favourites, check seller reviews and send an offer.
3. **Agree on a price.** An accepted offer gives the buyer 24 hours to use the agreed price. The item stays available until someone checks out.
4. **Check out.** Loopify reserves the items for 15 minutes and creates one order per seller. Each seller’s highest courier fee applies once. Self-pickup is free.
5. **Complete the sale.** The seller shares tracking details or marks the item ready for pickup. The buyer confirms receipt, then both parties can leave a review.

Loopify is a local portfolio project. Payments and refunds are simulated. No money changes hands.

## Applications

| Application | Features | Technology |
| --- | --- | --- |
| [Website](web/) | Marketplace, seller profiles, chat, offers and order tracking | React, TypeScript, Vite |
| [Mobile app](mobile/) | Shopping, selling, photo uploads, private messages and in-app notifications | React Native CLI, TypeScript, React Navigation |
| [Admin dashboard](web/src/AdminApp.tsx) | Order trends, reports, accounts, listing moderation, categories and audit history | React, shared web login |
| [Backend](backend/) | Authentication, marketplace rules, file storage and live updates | Java 21, Spring Boot, Spring Security, MySQL, Flyway |

The website and mobile app share one API. HTTP requests update records. Private WebSocket subscriptions tell clients when messages and notifications change. Administrators sign in on the website and go directly to the dashboard.

## Run locally

Follow the [first-time setup guide](docs/local-setup.md) to create the database, configure credentials and install dependencies. After setup, run each command block in a separate terminal from the repository root.

**Backend** · [API on port 8082](http://localhost:8082/api/categories)

```sh
cd backend
./gradlew bootRun
```

In PowerShell, use `.\gradlew.bat bootRun`. If the wrapper lacks execute permission on Linux or macOS, use `sh gradlew bootRun`.

**Website** · [Marketplace](http://localhost:5173) · [Administrator access](docs/local-setup.md#administrator-access)

```sh
cd web
yarn dev
```

**Mobile** · Metro on port 8081

```sh
cd mobile
yarn start
```

With Metro running, install the app from another terminal.

```sh
cd mobile
yarn android
```

For a physical Android phone, follow the [USB setup steps](mobile/README.md#android-phone-over-usb). On macOS, see [iOS setup](mobile/README.md#ios).

A new database starts with roles and categories. [Try a purchase with two accounts](docs/local-setup.md#try-a-purchase) to see a complete transaction.

## Technical guides

- [API endpoints and live events](docs/api-documentation.md)
- [Database tables and relationships](docs/database-design.md) · [Migrations and tests](database/README.md)
- [Web, mobile and admin design](docs/ui-ux-design.md)
- [Testing and troubleshooting](docs/local-setup.md#run-tests)
