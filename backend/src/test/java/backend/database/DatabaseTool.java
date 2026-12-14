package backend.database;

import org.flywaydb.core.Flyway;

/** Gradle databaseInfo / databaseMigrate / databaseValidate entry point; no HTTP/auth startup. */
public final class DatabaseTool {
    private DatabaseTool() { }

    static Flyway flyway(DatabaseSettings settings) {
        return Flyway.configure().dataSource(settings.url(), settings.username(), settings.password())
                .locations("classpath:db/migration").cleanDisabled(true).baselineOnMigrate(false)
                .validateOnMigrate(true).load();
    }

    public static void main(String[] args) throws Exception {
        if (args.length != 1 || !java.util.Set.of("info", "migrate", "validate").contains(args[0])) {
            throw new IllegalArgumentException("Expected info, migrate or validate.");
        }
        DatabaseSettings settings = DatabaseSettings.load();
        try (var connection = settings.connect(); var statement = connection.createStatement()) {
            if (!"loopify".equals(connection.getCatalog())) {
                throw new IllegalStateException("These local tasks target only the loopify database.");
            }
            System.out.println("MySQL " + connection.getMetaData().getDatabaseProductVersion());
            try (var rows = statement.executeQuery("SELECT COUNT(*) FROM information_schema.tables "
                    + "WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'")) {
                rows.next();
                System.out.println("Database loopify: " + rows.getInt(1) + " tables before operation.");
            }
        }
        Flyway flyway = flyway(settings);
        if ("migrate".equals(args[0])) {
            var result = flyway.migrate();
            System.out.println("Migrations applied: " + result.migrationsExecuted);
            flyway.validate();
        } else if ("validate".equals(args[0])) {
            flyway.validate();
        }
        for (var migration : flyway.info().all()) {
            System.out.println("Migration " + migration.getVersion() + ": " + migration.getState());
        }
    }
}
