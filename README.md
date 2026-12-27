# <img src="web/public/loopify.svg" width="38" alt=""> Loopify

Loopify is a secondhand marketplace for Malaysia. Members can list an item, negotiate a price in private chat, and arrange courier delivery or free self-pickup. One account works for both buying and selling.

**[Run Loopify locally](docs/local-setup.md)** · [API reference](docs/api-documentation.md) · [Database design](docs/database-design.md)

![Loopify homepage with marketplace search, the Sell action and six shopping categories](docs/images/marketplace.jpg)

## What you can try

| Area              | Features                                                                                                                                            |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Discover          | Search by keyword, location, category, condition or price. Browse similar items, share listings, save favourites and revisit recently viewed items. |
| Sell              | Upload photos, publish or pause listings, and manage a public seller profile with ratings and reviews.                                              |
| Negotiate         | Chat in real time, make offers and counteroffers, and receive private notifications.                                                                |
| Buy               | Check out items from several sellers, simulate payments and refunds, track deliveries and confirm pickup.                                           |
| Manage an account | Register with email or Google, manage login methods, reset a password, save addresses, block users and report problems.                                                   |
| Administer        | Review marketplace activity, moderate reports and listings, manage categories and accounts, and inspect the audit log.                              |

## Local development

Start with **JDK 21**, **MySQL**, **Node.js** and **Yarn 4**. Follow the [setup guide](docs/local-setup.md) to create the database and configure your local credentials. Google and email delivery are optional.

After setup, start each service in a separate terminal from the `Loopify` folder.

**Web**

```sh
cd web
yarn dev
```

Customers and administrators use the [same login page](http://localhost:5173/login). [Create a dedicated administrator](docs/local-setup.md#administrator-access) to open the dashboard at `/admin` after login.

**Mobile**

```sh
cd mobile
yarn start
```

On a new PC, follow the [Android Studio and USB setup guide](mobile/README.md#android-phone-over-usb) first. Once your phone is connected and the ports are forwarded, run `yarn android` in another terminal from `mobile/`.

**Backend**

```sh
cd backend
./gradlew bootRun
```

In Windows PowerShell, use `.\gradlew.bat bootRun`. If macOS or Linux reports `Permission denied`, use `sh gradlew bootRun`.

Open [Loopify](http://localhost:5173). A new database includes categories and roles. [Try a purchase with two accounts](docs/local-setup.md#try-a-purchase) to populate it.

## How it works

The [React website](web/) uses TypeScript and Vite. It sends HTTP requests to the [Spring Boot API](backend/) and receives live updates over WebSocket and STOMP. Spring Security handles authentication. The API stores records in MySQL, manages schema changes with Flyway and saves uploaded images on disk.

```mermaid
flowchart LR
    Web[React website] <-->|REST and STOMP| API[Spring Boot]
    API <--> DB[(MySQL)]
    API <--> Files[Listing photos and avatars]
    API --> Mail[SMTP]
    API --> Google[Google Identity Services]
```

Each listing represents one item. Accepting an offer gives the buyer 24 hours to use the agreed price. Other buyers can still check out first. Checkout reserves items for 15 minutes and creates a separate order for each seller.

## Documentation

| Guide                                      | What it covers                                                               |
| ------------------------------------------ | ---------------------------------------------------------------------------- |
| [Local setup](docs/local-setup.md)         | Installation, optional integrations, testing and troubleshooting             |
| [API reference](docs/api-documentation.md) | Request examples, authentication, marketplace endpoints and real-time events |
| [Database management](database/README.md)  | Flyway migrations, schema validation and maintenance                         |
| [Database design](docs/database-design.md) | Table definitions, constraints and business rules                            |
| [Editable ERD](docs/diagrams/erd.drawio)   | Draw.io diagrams of the schema before the V4 authentication changes          |
| [UI guidelines](docs/ui-ux-design.md)      | Shared visual and accessibility conventions                                  |
