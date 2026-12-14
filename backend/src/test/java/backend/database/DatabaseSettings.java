package backend.database;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.Properties;

/** Shared configuration for local maintenance and isolated MySQL integration tests. */
final class DatabaseSettings {
    private static final String DEFAULT_URL = "jdbc:mysql://localhost:3306/loopify"
            + "?allowPublicKeyRetrieval=true&sslMode=DISABLED"
            + "&connectionTimeZone=UTC&forceConnectionTimeZoneToSession=true";
    private final String url;
    private final String username;
    private final String password;

    private DatabaseSettings(String url, String username, String password) {
        this.url = url;
        this.username = username;
        this.password = password;
    }

    static DatabaseSettings load() {
        Properties local = new Properties();
        Path file = Path.of("config", "application-local.properties");
        if (!Files.exists(file)) file = Path.of("backend", "config", "application-local.properties");
        if (Files.exists(file)) {
            try (var reader = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
                local.load(reader);
            } catch (IOException ex) {
                throw new IllegalStateException("Cannot read ignored local database configuration.", ex);
            }
        }
        String username = setting("DB_USERNAME", local, null);
        String password = setting("DB_PASSWORD", local, null);
        if (username == null || username.isBlank() || password == null) {
            throw new IllegalStateException("Set DB_USERNAME and DB_PASSWORD in the environment or "
                    + "backend/config/application-local.properties; see the example file.");
        }
        return new DatabaseSettings(setting("DB_URL", local, DEFAULT_URL), username, password);
    }

    private static String setting(String key, Properties local, String fallback) {
        String value = System.getenv(key);
        return value != null ? value : local.getProperty(key, fallback);
    }

    DatabaseSettings withSchema(String schema) {
        if (!schema.matches("[a-zA-Z0-9_]+")) throw new IllegalArgumentException("Invalid schema name.");
        int query = url.indexOf('?');
        String base = query < 0 ? url : url.substring(0, query);
        int slash = base.lastIndexOf('/');
        if (!base.startsWith("jdbc:mysql://") || slash < "jdbc:mysql://".length()) {
            throw new IllegalArgumentException("Use a JDBC MySQL URL with an explicit database name.");
        }
        return new DatabaseSettings(base.substring(0, slash + 1) + schema
                + (query < 0 ? "" : url.substring(query)), username, password);
    }

    Connection connect() throws SQLException { return DriverManager.getConnection(url, username, password); }
    String url() { return url; }
    String username() { return username; }
    String password() { return password; }
}
