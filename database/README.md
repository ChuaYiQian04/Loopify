# Loopify database

Flyway manages the `loopify` schema. For a first installation, start with the [local setup guide](../docs/local-setup.md). This page covers schema maintenance and integration tests.

## Schema contents

- 27 application tables, 251 application columns, 46 foreign keys and 80 enforced CHECK constraints.
- One additional `flyway_schema_history` table recording migration versions and checksums.
- `USER` and `ADMIN` role definitions. No user accounts, passwords or sample products are seeded.
- InnoDB tables with utf8mb4 and utf8mb4_0900_ai_ci defaults. Email uniqueness is case-insensitive with accent-sensitive comparison; status/code/reference fields use case-sensitive comparison.

The pre-V4 editable ERD is [docs/diagrams/erd.drawio](../docs/diagrams/erd.drawio), with the complete [data dictionary](../docs/database-design.md). SQL migrations are under [backend/src/main/resources/db/migration](../backend/src/main/resources/db/migration).

| Migration | Purpose |
|---|---|
| V1__create_initial_schema.sql | Sets schema defaults, creates all tables, indexes and checks, then adds foreign keys after both ends exist. |
| V2__seed_roles.sql | Inserts USER and ADMIN permission definitions. |
| V3__seed_categories.sql | Adds the initial two-level category tree, preserving existing slugs. |
| V4__account_recovery_and_google.sql | Adds a unique Google subject and one reset token digest per user. |
| V5__reset_user_update_rule.sql | Makes the password reset foreign key update rule explicitly RESTRICT. |

## Local configuration

Use JDK 21 and an existing MySQL `loopify` database. MySQL 8.0.16+ is the design minimum for enforced checks; this implementation was tested on the installed 26.10.0 server. For a new installation, create the empty database before running Flyway:

```sql
CREATE DATABASE loopify CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
```

Set `DB_USERNAME` and `DB_PASSWORD` in the ignored `backend/config/application-local.properties` file. Use `backend/config/application-local.properties.example` as a template. To change the database URL, uncomment and edit `DB_URL` in the same local file. Environment variables take precedence. The external file is discovered when starting from either the repository root or backend directory and is never packaged in the JAR. Run the Gradle commands below from `backend/`.

Keep the credentials file out of Git and avoid printing its values in logs. The default JDBC URL disables TLS for local development. Configure a secure connection and a dedicated database account before deployment.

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

The [migration tests](../backend/src/test/java/backend/database/DatabaseMigrationTests.java) cover the following behaviours. The [authentication tests](../backend/src/test/java/backend/database/AuthApiTests.java) exercise the HTTP API separately.

1. Spring Boot startup with Flyway and Hibernate validation, role seeds, and a repeat migration applying zero changes.
2. Every application table, column type/nullability/generated flag, unique key, secondary index, foreign-key deletion/update rule, and enforced CHECK name compared with the ERD-derived contract.
3. Duplicate emails (including case variation), favourites and blocks; missing foreign-key targets and self-blocking.
4. Invalid amounts/statuses, incomplete reservations, self-purchases, invalid ratings and missing/ambiguous report targets.
5. Multiple failed payment attempts, exactly one successful attempt per order and preservation of that guard after a refund.
6. Historical title/price snapshots and restrictive deletion of purchased listings/orders.
7. Two independent transactions competing to reserve one listing, with exactly one successful conditional update.
8. Upgrading a schema with the original V4 checksum to V5 without repairing migration history.

Hibernate validates the mapped account, role, membership and refresh token fields. The metadata test covers all 27 application tables. For browser tests that exercise the marketplace against an isolated database, see [Run tests](../docs/local-setup.md#run-tests).

Flyway 12.11.0 reports that MySQL 26.10 is newer than its verified server range (the warning names 9.4 as its latest verified version). Migrations, checksum validation and the integration suite all passed on this server. Keep this compatibility warning visible when upgrading either dependency; no verification warning was suppressed.

## Changing the schema

Once applied or shared, V1 through V5 are immutable. Add V6 and subsequent migrations for changes; do not edit historical checksums, disable validation, delete history rows or use Hibernate update to bypass migrations. MySQL DDL is not transactionally rolled back as a complete multi-statement migration. If an initial migration fails, inspect the schema and error before any recovery operation; do not automatically clean or repair it.

1. Add a new SQL file under [db/migration](../backend/src/main/resources/db/migration) using the next version number, such as `V6__describe_change.sql`.
2. Update the [schema contract](../backend/src/test/resources/database-schema-contract.properties), [data dictionary](../docs/database-design.md) and [ERD](../docs/diagrams/erd.drawio) to reflect the change. Adjust integration tests that depend on the migration version or schema.
3. From `backend/`, run `.\gradlew.bat build` to test against temporary MySQL databases. After the tests pass, run `.\gradlew.bat databaseMigrate` to apply and validate the migration on your local `loopify` database.

### Implementation notes

Categories have fixed parents. New children may only be created under a root category, preventing cycles. User-block foreign keys use RESTRICT so MySQL can enforce the no-self-block rule. Account deactivation preserves the user record. A permanent purge must explicitly remove block relationships first.
