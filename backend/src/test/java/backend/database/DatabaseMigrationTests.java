package backend.database;

import backend.BackendApplication;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.sql.SQLException;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import java.util.Properties;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

@DirtiesContext
@SpringBootTest(classes = BackendApplication.class, webEnvironment = SpringBootTest.WebEnvironment.NONE)
@Transactional
class DatabaseMigrationTests {
    private static final IsolatedDatabase DATABASE = IsolatedDatabase.create(DatabaseSettings.load());
    @Autowired private JdbcTemplate jdbc;
    @Autowired private Flyway flyway;

    @DynamicPropertySource
    static void configure(DynamicPropertyRegistry properties) {
        properties.add("spring.datasource.url", () -> DATABASE.settings().url());
        properties.add("spring.datasource.username", () -> DATABASE.settings().username());
        properties.add("spring.datasource.password", () -> DATABASE.settings().password());
    }

    @AfterAll
    static void removeTestSchema() { DATABASE.close(); }

    @Test
    void applicationStartsWithFlywayAndMigrationsAreRepeatableWithoutChanges() {
        assertEquals("6", flyway.info().current().getVersion().toString());
        assertDoesNotThrow(() -> flyway.validate());
        assertEquals(0, flyway.migrate().migrationsExecuted);
        assertEquals(Set.of("ADMIN", "USER"), new TreeSet<>(jdbc.queryForList("SELECT code FROM roles", String.class)));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM users", Integer.class));
        assertEquals(0, jdbc.queryForObject("SELECT TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), NOW())", Integer.class));
        assertEquals(java.sql.Connection.TRANSACTION_READ_COMMITTED,
                jdbc.execute((org.springframework.jdbc.core.ConnectionCallback<Integer>)
                        connection -> connection.getTransactionIsolation()));
    }

    @Test
    void upgradesFromOriginalRecoveryMigrationWithoutRepair() {
        try (var database = IsolatedDatabase.create(DatabaseSettings.load())) {
            var settings = database.settings();
            var original = Flyway.configure().dataSource(settings.url(), settings.username(), settings.password())
                    .target("4").load();
            original.migrate();
            assertEquals(1471506188, original.info().current().getChecksum());
            var upgrade = DatabaseTool.flyway(settings);
            var db = new JdbcTemplate(new DriverManagerDataSource(settings.url(), settings.username(), settings.password()));
            db.update("INSERT INTO users(email,password_hash,display_name,google_subject) VALUES " +
                    "('google@example.org','placeholder','Google','google-id'),('local@example.org','original','Local',NULL)");
            assertEquals(2, upgrade.migrate().migrationsExecuted);
            assertNull(db.queryForObject("SELECT password_hash FROM users WHERE google_subject='google-id'", String.class));
            assertEquals("original", db.queryForObject("SELECT password_hash FROM users WHERE email='local@example.org'", String.class));
            assertThrows(DataAccessException.class, () -> db.update("UPDATE users SET google_subject=NULL WHERE google_subject='google-id'"));
            upgrade.validate();
        }
    }

    @Test
    void actualSchemaMatchesEveryErdColumnRelationshipUniqueKeyIndexAndCheck() throws Exception {
        Properties contract = new Properties();
        try (InputStream input = getClass().getResourceAsStream("/database-schema-contract.properties")) {
            assertNotNull(input);
            contract.load(input);
        }
        List<String> tables = Arrays.asList(contract.getProperty("tables").split(","));
        assertEquals(new TreeSet<>(tables), new TreeSet<>(jdbc.queryForList("SELECT table_name FROM information_schema.tables "
                + "WHERE table_schema = DATABASE() AND table_name <> 'flyway_schema_history'", String.class)));
        int columnCount = 0;
        int fkCount = 0;
        for (String table : tables) {
            assertEquals("InnoDB", jdbc.queryForObject("SELECT engine FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name=?", String.class, table));
            assertEquals("utf8mb4_0900_ai_ci", jdbc.queryForObject("SELECT table_collation FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name=?", String.class, table));
            List<String> columns = Arrays.asList(contract.getProperty(table + ".columns").split(","));
            assertEquals(columns, jdbc.queryForList("SELECT column_name FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=? ORDER BY ordinal_position", String.class, table));
            for (String column : columns) {
                String[] expected = contract.getProperty(table + "." + column).split("\\|", -1);
                var actual = jdbc.queryForMap("SELECT column_type, is_nullable, extra FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=? AND column_name=?", table, column);
                String type = expected[0].equals("BOOLEAN") ? "TINYINT(1)" : expected[0];
                assertEquals(type, actual.get("COLUMN_TYPE").toString().toUpperCase(), table + "." + column);
                assertEquals(expected[1], actual.get("IS_NULLABLE"), table + "." + column);
                assertEquals(expected[2].equals("GENERATED"), actual.get("EXTRA").toString().contains("STORED GENERATED"), table + "." + column);
                String fk = contract.getProperty(table + ".fk." + column);
                if (fk != null) {
                    fkCount++;
                    String[] relation = fk.split("\\|");
                    var reference = jdbc.queryForMap("SELECT k.referenced_table_name, r.delete_rule, r.update_rule FROM information_schema.key_column_usage k JOIN information_schema.referential_constraints r ON r.constraint_schema=k.constraint_schema AND r.constraint_name=k.constraint_name WHERE k.table_schema=DATABASE() AND k.table_name=? AND k.column_name=? AND k.referenced_table_name IS NOT NULL", table, column);
                    assertEquals(relation[0], reference.get("REFERENCED_TABLE_NAME"));
                    assertEquals(relation[1], reference.get("DELETE_RULE"));
                    assertEquals("RESTRICT", reference.get("UPDATE_RULE"));
                }
            }
            columnCount += columns.size();
            Set<String> actualChecks = new TreeSet<>(jdbc.queryForList("SELECT constraint_name FROM information_schema.table_constraints WHERE table_schema=DATABASE() AND table_name=? AND constraint_type='CHECK' AND enforced='YES'", String.class, table));
            String checkList = contract.getProperty(table + ".checks");
            assertEquals(checkList.isEmpty() ? Set.of() : new TreeSet<>(List.of(checkList.split(","))), actualChecks);
            Set<String> uniqueKeys = new TreeSet<>(jdbc.queryForList("SELECT GROUP_CONCAT(column_name ORDER BY seq_in_index SEPARATOR ',') AS cols FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name=? AND non_unique=0 AND index_name <> 'PRIMARY' GROUP BY index_name", String.class, table));
            String uniqueList = contract.getProperty(table + ".unique");
            assertEquals(uniqueList.isEmpty() ? Set.of() : new TreeSet<>(List.of(uniqueList.split(";"))), uniqueKeys);
            Set<String> indexes = new TreeSet<>(jdbc.queryForList("SELECT GROUP_CONCAT(column_name ORDER BY seq_in_index SEPARATOR ',') AS cols FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name=? AND non_unique=1 GROUP BY index_name", String.class, table));
            String indexList = contract.getProperty(table + ".indexes");
            assertEquals(indexList.isEmpty() ? Set.of() : new TreeSet<>(List.of(indexList.split(";"))), indexes);
        }
        assertEquals(251, columnCount);
        assertEquals(46, fkCount);
        assertEquals(46, jdbc.queryForObject("SELECT COUNT(*) FROM information_schema.referential_constraints WHERE constraint_schema=DATABASE()", Integer.class));
    }

    @Test
    void duplicateEmailsFavouritesBlocksAndInvalidForeignKeysAreRejected() {
        Fixture f = fixture(jdbc);
        sqlError(1062, () -> user(jdbc, "SELLER@EXAMPLE.COM"));
        jdbc.update("INSERT INTO favourites (user_id,listing_id) VALUES (?,?)", f.buyer(), f.listing());
        sqlError(1062, () -> jdbc.update("INSERT INTO favourites (user_id,listing_id) VALUES (?,?)", f.buyer(), f.listing()));
        sqlError(1452, () -> jdbc.update("INSERT INTO favourites (user_id,listing_id) VALUES (?,?)", f.buyer(), Long.MAX_VALUE));
        sqlError(3819, () -> jdbc.update("INSERT INTO user_blocks (blocker_id,blocked_id) VALUES (?,?)", f.buyer(), f.buyer()));
        jdbc.update("INSERT INTO user_blocks (blocker_id,blocked_id) VALUES (?,?)", f.buyer(), f.seller());
        sqlError(1062, () -> jdbc.update("INSERT INTO user_blocks (blocker_id,blocked_id) VALUES (?,?)", f.buyer(), f.seller()));
    }

    @Test
    void moneyStatusesReservationsReviewsAndReportTargetsHaveDatabaseGuards() {
        Fixture f = fixture(jdbc);
        sqlError(3819, () -> jdbc.update("UPDATE listings SET price=-1 WHERE id=?", f.listing()));
        sqlError(3819, () -> jdbc.update("UPDATE listings SET listing_status='active' WHERE id=?", f.listing()));
        sqlError(3819, () -> jdbc.update("UPDATE listings SET listing_status='RESERVED' WHERE id=?", f.listing()));
        long order = order(jdbc, f.buyer(), f.seller());
        sqlError(3819, () -> jdbc.update("UPDATE orders SET total_amount=1 WHERE id=?", order));
        sqlError(3819, () -> jdbc.update("UPDATE orders SET seller_id=buyer_id WHERE id=?", order));
        sqlError(3819, () -> jdbc.update("INSERT INTO reviews (order_id,reviewer_id,reviewee_id,rating) VALUES (?,?,?,6)", order, f.buyer(), f.seller()));
        sqlError(3819, () -> jdbc.update("INSERT INTO reports (reporter_id,reason_code,details) VALUES (?,'SPAM','test')", f.buyer()));
        sqlError(3819, () -> jdbc.update("INSERT INTO reports (reporter_id,reported_user_id,reported_listing_id,reason_code,details) VALUES (?,?,?,'SPAM','test')", f.buyer(), f.seller(), f.listing()));
        jdbc.update("INSERT INTO reports (reporter_id,reported_listing_id,reason_code,details) VALUES (?,?,'SPAM','test')", f.buyer(), f.listing());
        jdbc.update("UPDATE listings SET listing_status='RESERVED', reserved_order_id=?, reservation_expires_at=TIMESTAMPADD(MINUTE,15,UTC_TIMESTAMP(6)) WHERE id=?", order, f.listing());
        assertEquals(order, jdbc.queryForObject("SELECT reserved_order_id FROM listings WHERE id=?", Long.class, f.listing()));
    }

    @Test
    void paymentRetriesKeepOnlyOneSuccessfulAttemptEvenAfterRefund() {
        Fixture f = fixture(jdbc);
        long order = order(jdbc, f.buyer(), f.seller());
        payment(order, 1, "FAILED");
        payment(order, 2, "FAILED");
        payment(order, 3, "SUCCEEDED");
        sqlError(1062, () -> payment(order, 4, "SUCCEEDED"));
        jdbc.update("UPDATE payments SET refund_status='SUCCEEDED',refunded_at=UTC_TIMESTAMP(6) WHERE order_id=? AND payment_status='SUCCEEDED'", order);
        sqlError(1062, () -> payment(order, 5, "SUCCEEDED"));
        assertEquals(3, jdbc.queryForObject("SELECT COUNT(*) FROM payments WHERE order_id=?", Integer.class, order));
        assertEquals(order, jdbc.queryForObject("SELECT successful_order_id FROM payments WHERE order_id=? AND payment_status='SUCCEEDED'", Long.class, order));
    }

    @Test
    void historicalOrdersPreventDeletingTheirListingAndKeepSnapshots() {
        Fixture f = fixture(jdbc);
        long order = order(jdbc, f.buyer(), f.seller());
        jdbc.update("INSERT INTO order_items (order_id,listing_id,title_snapshot,image_key_snapshot,condition_snapshot,unit_price) VALUES (?,?,'Original title','demo/cover.jpg','GOOD',85.00)", order, f.listing());
        jdbc.update("UPDATE listings SET title='Changed title',price=100 WHERE id=?", f.listing());
        assertEquals("Original title", jdbc.queryForObject("SELECT title_snapshot FROM order_items WHERE order_id=?", String.class, order));
        assertEquals("85.00", jdbc.queryForObject("SELECT unit_price FROM order_items WHERE order_id=?", java.math.BigDecimal.class, order).toPlainString());
        sqlError(1451, () -> jdbc.update("DELETE FROM listings WHERE id=?", f.listing()));
        sqlError(1451, () -> jdbc.update("DELETE FROM orders WHERE id=?", order));
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void concurrentConditionalReservationsHaveExactlyOneWinner() throws Exception {
        try (IsolatedDatabase racing = IsolatedDatabase.create(DatabaseSettings.load())) {
            DatabaseTool.flyway(racing.settings()).migrate();
            var source = new DriverManagerDataSource(racing.settings().url(), racing.settings().username(), racing.settings().password());
            JdbcTemplate db = new JdbcTemplate(source);
            Fixture f = fixture(db);
            long anotherBuyer = user(db, "other@example.com");
            long first = order(db, f.buyer(), f.seller());
            long second = order(db, anotherBuyer, f.seller());
            CountDownLatch start = new CountDownLatch(1);
            try (var executor = Executors.newFixedThreadPool(2)) {
                Callable<Integer> reserveFirst = () -> reserve(racing.settings(), start, f.listing(), first);
                Callable<Integer> reserveSecond = () -> reserve(racing.settings(), start, f.listing(), second);
                var a = executor.submit(reserveFirst);
                var b = executor.submit(reserveSecond);
                start.countDown();
                assertEquals(1, a.get(15, TimeUnit.SECONDS) + b.get(15, TimeUnit.SECONDS));
            }
            Long winner = db.queryForObject("SELECT reserved_order_id FROM listings WHERE id=?", Long.class, f.listing());
            assertTrue(Set.of(first, second).contains(winner));
        }
    }

    private static int reserve(DatabaseSettings settings, CountDownLatch start, long listing, long order) throws Exception {
        assertTrue(start.await(5, TimeUnit.SECONDS));
        try (var connection = settings.connect()) {
            connection.setAutoCommit(false);
            connection.setTransactionIsolation(java.sql.Connection.TRANSACTION_READ_COMMITTED);
            try (var statement = connection.prepareStatement("UPDATE listings SET listing_status='RESERVED',reserved_order_id=?,reservation_expires_at=TIMESTAMPADD(MINUTE,15,UTC_TIMESTAMP(6)) WHERE id=? AND listing_status='ACTIVE'")) {
                statement.setLong(1, order);
                statement.setLong(2, listing);
                int count = statement.executeUpdate();
                connection.commit();
                return count;
            }
        }
    }

    private void payment(long order, int attempt, String status) {
        jdbc.update("INSERT INTO payments (order_id,attempt_no,payment_reference,request_key,payment_method,amount,currency,payment_status,processed_at) VALUES (?,?,?,?,'SIMULATED_CARD',85.00,'MYR',?,UTC_TIMESTAMP(6))", order, attempt, UUID.randomUUID().toString(), uuidBytes(), status);
    }

    private static long user(JdbcTemplate db, String email) {
        db.update("INSERT INTO users (email,password_hash,display_name) VALUES (?,'test-fixture-hash-not-a-real-login','Test user')", email);
        return db.queryForObject("SELECT id FROM users WHERE email=?", Long.class, email);
    }

    private static Fixture fixture(JdbcTemplate db) {
        long seller = user(db, "seller@example.com");
        long buyer = user(db, "buyer@example.com");
        String slug = UUID.randomUUID().toString();
        db.update("INSERT INTO categories (name,slug) VALUES ('Test category',?)", slug);
        long category = db.queryForObject("SELECT id FROM categories WHERE slug=?", Long.class, slug);
        db.update("INSERT INTO listings (seller_id,category_id,title,description,item_condition,price,city,state_region,listing_status,courier_fee) VALUES (?,?,'Test chair','Test item','GOOD',85.00,'Petaling Jaya','Selangor','ACTIVE',8.00)", seller, category);
        long listing = db.queryForObject("SELECT id FROM listings WHERE seller_id=?", Long.class, seller);
        return new Fixture(seller, buyer, listing);
    }

    private static long order(JdbcTemplate db, long buyer, long seller) {
        byte[] key = uuidBytes();
        db.update("INSERT INTO orders (checkout_key,checkout_fingerprint,buyer_id,seller_id,buyer_name_snapshot,seller_name_snapshot,subtotal,shipping_fee,total_amount,delivery_method,pickup_location,payment_due_at) VALUES (?,?,?,?,'Test buyer','Test seller',85.00,0,85.00,'SELF_PICKUP','Demo meetup',TIMESTAMPADD(MINUTE,15,UTC_TIMESTAMP(6)))", key, new byte[32], buyer, seller);
        return db.queryForObject("SELECT id FROM orders WHERE buyer_id=? AND checkout_key=? AND seller_id=?", Long.class, buyer, key, seller);
    }

    private static byte[] uuidBytes() { return HexFormat.of().parseHex(UUID.randomUUID().toString().replace("-", "")); }

    private static void sqlError(int expectedCode, Runnable operation) {
        DataAccessException ex = assertThrows(DataAccessException.class, operation::run);
        assertInstanceOf(SQLException.class, ex.getMostSpecificCause());
        assertEquals(expectedCode, ((SQLException) ex.getMostSpecificCause()).getErrorCode());
    }

    private record Fixture(long seller, long buyer, long listing) { }
}
