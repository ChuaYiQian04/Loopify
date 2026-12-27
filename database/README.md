# Database maintenance

Loopify stores marketplace records in MySQL. Flyway applies pending [SQL migrations](../backend/src/main/resources/db/migration/) when Spring Boot starts. Hibernate validates its mappings against the resulting schema.

For a new database, follow [local setup](../docs/local-setup.md#create-the-database). For table definitions, see the [data dictionary](../docs/database-design.md#data-dictionary).

## Migration history

| Version | Change |
| --- | --- |
| V1 | Creates the marketplace tables, foreign keys, indexes and checks. |
| V2 | Adds the `USER` and `ADMIN` roles. |
| V3 | Seeds the initial category tree. |
| V4 | Adds Google identities and password reset tokens. |
| V5 | Sets the reset token foreign key’s update rule to `RESTRICT`. |
| V6 | Allows Google-only accounts to have a null password hash. Each account needs at least one login method. |

The schema contains 27 application tables. Flyway keeps versions and checksums separately in `flyway_schema_history`. The seed migrations create no accounts or listings.

## Inspect and update a local database

Run these tasks from `backend/`. They use the connection in `config/application-local.properties` and run without starting the API.

| Task | Git Bash, macOS or Linux | Windows PowerShell |
| --- | --- | --- |
| List applied and pending migrations | `sh gradlew databaseInfo` | `.\gradlew.bat databaseInfo` |
| Check migration history and checksums | `sh gradlew databaseValidate` | `.\gradlew.bat databaseValidate` |
| Apply pending migrations | `sh gradlew databaseMigrate` | `.\gradlew.bat databaseMigrate` |

## Changing the schema

1. Add the next numbered SQL migration, for example `V7__describe_change.sql`. Keep applied migrations unchanged so other installations can validate their checksums.
2. Update the [schema contract](../backend/src/test/resources/database-schema-contract.properties), [database reference](../docs/database-design.md) and affected tests.
3. Run `sh gradlew build` or `.\gradlew.bat build`. Check the migration status before applying changes to your development database.

If a migration fails, compare the failing statement with the tables and migration history. Earlier DDL statements may already have taken effect. For a checksum mismatch, restore the original migration from Git and put the correction in a new file.

## Integration tests

The [migration tests](../backend/src/test/java/backend/database/DatabaseMigrationTests.java) check schema metadata, constraints and competing reservations. Backend integration tests create temporary `loopify_test_*` databases and remove them afterwards. The test account needs permission to create and drop those databases.

[Browser tests](../docs/local-setup.md#run-tests) cover transactions from the client through the API. For backups, keep the uploaded image directory together with the database dump.
