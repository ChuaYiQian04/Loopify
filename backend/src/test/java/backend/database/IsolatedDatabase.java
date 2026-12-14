package backend.database;

import java.sql.SQLException;
import java.util.UUID;

/** Creates and removes only a new, uniquely named schema owned by the current test run. */
final class IsolatedDatabase implements AutoCloseable {
    private final DatabaseSettings admin;
    private final DatabaseSettings settings;
    private final String name;
    private boolean created;

    private IsolatedDatabase(DatabaseSettings source) {
        admin = source.withSchema("mysql");
        name = "loopify_test_" + UUID.randomUUID().toString().replace("-", "");
        settings = source.withSchema(name);
    }

    static IsolatedDatabase create(DatabaseSettings source) {
        IsolatedDatabase database = new IsolatedDatabase(source);
        try (var connection = database.admin.connect(); var statement = connection.createStatement()) {
            // No IF NOT EXISTS: a collision must fail rather than reuse another schema.
            statement.execute("CREATE DATABASE `" + database.name
                    + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci");
            database.created = true;
            return database;
        } catch (SQLException ex) {
            throw new IllegalStateException("Cannot create the isolated MySQL test schema. "
                    + "The development account needs CREATE/DROP DATABASE privileges.", ex);
        }
    }

    DatabaseSettings settings() { return settings; }

    @Override
    public void close() {
        if (!created || !name.matches("loopify_test_[0-9a-f]{32}")) return;
        try (var connection = admin.connect(); var statement = connection.createStatement()) {
            statement.execute("DROP DATABASE `" + name + "`");
            created = false;
        } catch (SQLException ex) {
            throw new IllegalStateException("Could not remove the test-owned schema " + name, ex);
        }
    }
}
