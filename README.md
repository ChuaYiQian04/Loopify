# Loopify

**Keep good things going. Buy. Sell. Reuse. Repeat.**

Loopify is a cross-platform consumer-to-consumer marketplace for buying and selling preloved items. It aims to make secondhand shopping accessible while encouraging reuse and giving useful products another life.

This personal portfolio project explores full-stack development through a React website, a React Native mobile application and a shared Spring Boot REST API backed by MySQL. Prices use Malaysian ringgit (MYR). Payment functionality will be simulated for demonstration purposes.

## Project status

**In development — database design phase.** The web, mobile and backend applications are scaffolded. The database design and editable ERD are available; marketplace features, database migrations and backend entities have not been implemented yet.

| Phase | Status |
|---|---|
| Project and local environment setup | Completed |
| Relational database design and ERD | Design documented; structural checks pass |
| Flyway migrations and backend entities | Planned |
| Authentication and marketplace APIs | Planned |
| Customer website and mobile screens | Planned |
| Messaging, simulated payments and administration | Planned |

## Planned capabilities

- **Accounts:** one account for both buying and selling, profiles, delivery addresses and separate administrator permissions.
- **Marketplace:** categories, search and filters, multiple listing images, favourites and recently viewed items.
- **Selling and negotiation:** listing management, offers, counteroffers and negotiation history.
- **Purchasing:** multi-seller carts, checkout reservations, separate orders per seller and simulated payment attempts.
- **Fulfilment:** courier delivery, self-pickup, order tracking and transaction history.
- **Community and moderation:** buyer–seller messaging, notifications, transaction-based reviews, reports, blocking and a web-only administrator dashboard.

These describe the intended product scope, rather than features currently available in the starter applications.

## Technology stack

| Area | Technologies |
|---|---|
| Website | React, TypeScript, Vite, React Router, Axios, Tailwind CSS |
| Mobile | React Native, Expo, Expo Router, TypeScript, Axios |
| Backend | Java 21, Spring Boot, Gradle, Spring Web MVC, Spring Data JPA, Hibernate, Spring Security, Jakarta Validation |
| Database | MySQL, InnoDB, utf8mb4 |
| Planned backend additions | JWT authentication, WebSocket messaging, Flyway migrations |
| Development tools | Git, VS Code, DBeaver, Draw.io |

Both clients communicate independently with the same backend. Controllers will accept and return DTOs, services will handle business rules, and repositories will access MySQL. Clients do not connect directly to the database.

## Database design

The proposed schema contains **26 tables, 246 columns and 45 foreign-key relationships**. It covers accounts and authorization, listings, offers, carts, orders, payments, fulfilment, messaging, reviews, notifications and moderation.

Key decisions include:

- Each listing represents one unique item.
- Buying and selling use the same user account; administrator access is assigned separately.
- A multi-seller checkout creates one order per seller, with independent simulated payments and fulfilment.
- Accepted offers remain valid for 24 hours without reserving the item. Checkout creates a 15-minute reservation.
- Orders preserve purchase prices, listing details and delivery information as historical snapshots.
- Transactional locking and database constraints are planned to prevent duplicate purchases and successful payments.

Read the [database design and complete data dictionary](docs/database-design.md), or open the [editable ERD](docs/diagrams/erd.drawio) with Draw.io or VS Code's Draw.io Integration extension. The diagram includes a complete master ERD and eight focused module pages.

The diagram and dictionary share one generator. To regenerate them:

```shell
node docs/tools/build-database-design.cjs
```

To validate their structure and consistency on Windows:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File docs/tools/validate-database-design.ps1
```

These tools operate on documentation only. They do not create a MySQL schema or test runtime transaction behavior.

## Repository structure

```text
Loopify/
├── web/                         # React website
├── mobile/                      # Expo / React Native application
├── backend/                     # Spring Boot application
├── docs/
│   ├── diagrams/erd.drawio       # Editable database diagram
│   ├── tools/                   # ERD generation and validation tools
│   ├── database-design.md       # Schema, constraints and workflow decisions
│   └── project-status.md        # Initial project inspection and dependency inventory
└── README.md
```

## Local development

Prerequisites: Node.js and npm compatible with the application dependencies, JDK 21 and MySQL. The backend includes a Gradle wrapper.

| Service | Development address |
|---|---|
| Website | http://localhost:5173 |
| Backend | http://localhost:8081 |
| Expo Metro | Port 8082 |
| MySQL | localhost:3306, database `loopify` |

Use a separate terminal for each application, starting from the repository root.

**Website**

```shell
cd web
npm ci
npm run dev
```

**Mobile**

```shell
cd mobile
npm ci
npm run start -- --port 8082
```

Use a reachable development-machine address for the mobile API connection when running on a physical device or emulator. The example configuration files are [web/.env.example](web/.env.example) and [mobile/.env.example](mobile/.env.example); their values document the intended API endpoints. The starter clients do not yet implement marketplace API calls.

**Backend — Windows PowerShell**

Create the local `loopify` database and provide `DB_USERNAME` and `DB_PASSWORD` as environment variables, then run:

```powershell
cd backend
.\gradlew.bat bootRun
```

The current backend configuration uses Hibernate `ddl-auto=update`. Flyway migrations and Hibernate schema validation are planned for the implementation phase. Spring Security is installed, but application login and JWT flows are not configured yet.

Keep database passwords, JWT secrets and other credentials out of version control. No real payment gateway or production deployment is required for the current portfolio scope.
