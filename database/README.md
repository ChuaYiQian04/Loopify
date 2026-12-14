# Loopify database

The `loopify` schema is managed by Flyway. The initial migrations have been applied locally and validated against MySQL 26.10.0.

## Schema contents

- 26 application tables, 246 application columns, 45 foreign keys and 80 enforced CHECK constraints.
- One additional `flyway_schema_history` table recording migration versions and checksums.
- `USER` and `ADMIN` role definitions. No user accounts, passwords or sample products are seeded.
- InnoDB tables with utf8mb4 and utf8mb4_0900_ai_ci defaults. Email uniqueness is case-insensitive with accent-sensitive comparison; status/code/reference fields use case-sensitive comparison.

The editable ERD is [docs/diagrams/erd.drawio](../docs/diagrams/erd.drawio), with the complete [data dictionary](../docs/database-design.md). SQL migrations are under [backend/src/main/resources/db/migration](../backend/src/main/resources/db/migration).

| Migration | Purpose |
|---|---|
| V1__create_initial_schema.sql | Sets schema defaults, creates all tables, indexes and checks, then adds foreign keys after both ends exist. |
| V2__seed_roles.sql | Inserts USER and ADMIN permission definitions. |
| V3__seed_categories.sql | Adds the initial two-level category tree, preserving existing slugs. |

## Local configuration

Use JDK 21 and an existing MySQL `loopify` database. MySQL 8.0.16+ is the design minimum for enforced checks; this implementation was tested on the installed 26.10.0 server. For a new installation, create the empty database before running Flyway:

```sql
CREATE DATABASE loopify CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
```

Set `DB_USERNAME`, `DB_PASSWORD` and optionally `DB_URL` in your environment. Alternatively, copy `backend/config/application-local.properties.example` to `backend/config/application-local.properties` and edit the ignored copy. Environment variables take precedence. The external file is discovered when starting from either the repository root or backend directory and is never packaged in the JAR. Run the Gradle commands below from `backend/`.

The existing local credentials were preserved in that ignored file. Do not commit it, print its values in logs or use local root credentials for a deployed service. The JDBC default is local-only and disables TLS; configure an appropriate connection URL before any deployment.

## Commands

Run in Windows PowerShell from `backend/`:

```powershell
# Read migration status without changing the database.
.\gradlew.bat databaseInfo

# Apply pending migrations, then validate checksums.
.\gradlew.bat databaseMigrate

# Validate migration history against committed migration files.
.\gradlew.bat databaseValidate

# Run MySQL-backed tests and build the application.
.\gradlew.bat build
```

Application startup also runs pending migrations before Hibernate validation. `spring.jpa.hibernate.ddl-auto=validate` prevents Hibernate from creating or updating tables. `baseline-on-migrate=false` prevents silently adopting a nonempty unmanaged schema, and `clean-disabled=true` disables Flyway's clean operation. No maintenance task exposes clean, repair, baseline or arbitrary schema deletion. JDBC sessions use UTC and the application pool explicitly uses READ COMMITTED isolation; these settings are checked in the integration suite.

The maintenance commands target only the configured `loopify` schema and do not start the HTTP server. The backend's existing port setting, 8082, is preserved. Use a different Metro port, such as 8083, when running mobile alongside it.

## Validation performed

The database and authentication integration tests run against real MySQL, using uniquely created `loopify_test_<random ID>` schemas, not the development schema. The test account therefore needs CREATE/DROP DATABASE privileges. Each test-owned schema is removed after use; pre-existing schemas are never reused or deleted. Most test data is additionally rolled back per test.

The seven database tests cover the following behaviours. The [authentication tests](../backend/src/test/java/backend/database/AuthApiTests.java) exercise the HTTP API separately.

1. Spring Boot startup with Flyway and Hibernate validation, role seeds, and a repeat migration applying zero changes.
2. Every application table, column type/nullability/generated flag, unique key, secondary index, foreign-key deletion/update rule, and enforced CHECK name compared with the ERD-derived contract.
3. Duplicate emails (including case variation), favourites and blocks; missing foreign-key targets and self-blocking.
4. Invalid amounts/statuses, incomplete reservations, self-purchases, invalid ratings and missing/ambiguous report targets.
5. Multiple failed payment attempts, exactly one successful attempt per order and preservation of that guard after a refund.
6. Historical title/price snapshots and restrictive deletion of purchased listings/orders.
7. Two independent transactions competing to reserve one listing, with exactly one successful conditional update.

This verifies database behavior, not completed marketplace services. Participant authorization, category-cycle detection, checkout orchestration, offer expiry, total calculations, payment callbacks, WebSocket permissions and review eligibility must be implemented and tested in their respective backend phases. Hibernate validates the mapped account, role, membership and refresh token fields. The metadata test covers all 26 application tables.

Flyway 12.11.0 reports that MySQL 26.10 is newer than its verified server range (the warning names 9.4 as its latest verified version). Migrations, checksum validation and the integration suite all passed on this server. Keep this compatibility warning visible when upgrading either dependency; no verification warning was suppressed.

## Changing the schema

Once applied or shared, V1 through V3 are immutable. Add V4 and subsequent migrations for changes; do not edit historical checksums, disable validation, delete history rows or use Hibernate update to bypass migrations. MySQL DDL is not transactionally rolled back as a complete multi-statement migration. If an initial migration fails, inspect the schema and error before any recovery operation; do not automatically clean or repair it.

1. Add a new SQL file under [db/migration](../backend/src/main/resources/db/migration) using the next version number, such as `V3__describe_change.sql`.
2. Update the [schema contract](../backend/src/test/resources/database-schema-contract.properties), [data dictionary](../docs/database-design.md) and [ERD](../docs/diagrams/erd.drawio) to reflect the change. Adjust integration tests that depend on the migration version or schema.
3. From `backend/`, run `.\gradlew.bat build` to test against temporary MySQL databases. After the tests pass, run `.\gradlew.bat databaseMigrate` to apply and validate the migration on your local `loopify` database.

### Implementation notes

Categories have fixed parents. New children may only be created under a root category, preventing cycles. User-block foreign keys use RESTRICT so MySQL can enforce the no-self-block rule. Account deactivation preserves the user record. A permanent purge must explicitly remove block relationships first.
