package backend.database;

import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import java.io.File;
import java.util.concurrent.TimeUnit;
import static org.junit.jupiter.api.Assertions.*;

@EnabledIfEnvironmentVariable(named = "LOOPIFY_CHAT_BROWSER", matches = "true")
class ChatBrowserTests extends ApiTestSupport {
    private static final IsolatedDatabase DATABASE = IsolatedDatabase.create(DatabaseSettings.load());
    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry properties) { configure(properties,DATABASE); }
    @AfterAll
    static void cleanup() { DATABASE.close(); }

    @Test
    void buyerAndSeller(@org.junit.jupiter.api.io.TempDir java.nio.file.Path temp) throws Exception {
        register("seller@example.org");
        register("buyer@example.org");
        register("moderator@example.org");
        jdbc.update("""
                INSERT INTO user_roles(user_id,role_id)
                SELECT u.id,r.id FROM users u CROSS JOIN roles r
                WHERE u.email='moderator@example.org' AND r.code='ADMIN'
                """);
        jdbc.update("UPDATE users SET display_name='Mei Lin' WHERE email='seller@example.org'");
        jdbc.update("""
                INSERT INTO listings(seller_id,category_id,title,description,price,item_condition,city,state_region,courier_fee,listing_status)
                SELECT u.id,c.id,'Oak writing desk','Solid wood',250,'GOOD','Ipoh','Perak',0,'ACTIVE'
                FROM users u CROSS JOIN categories c WHERE u.email='seller@example.org' AND c.slug='furniture'
                """);
        for (String title : java.util.List.of("Oak stool", "Desk lamp")) {
            jdbc.update("""
                    INSERT INTO listings(seller_id,category_id,title,description,price,item_condition,city,state_region,courier_fee,listing_status)
                    SELECT seller_id,category_id,?,description,45,item_condition,city,state_region,5,'ACTIVE'
                    FROM listings WHERE title='Oak writing desk'
                    """, title);
        }
        jdbc.update("INSERT INTO listing_images(listing_id, storage_key, position) SELECT id,'desk.jpg',0 FROM listings");
        jdbc.update("""
                INSERT INTO addresses(user_id,label,recipient_name,phone,line1,city,state_region,postal_code)
                SELECT id,'Home','Alex','0123456789','12 Lane','Ipoh','Perak','30000' FROM users WHERE email='buyer@example.org'
                """);
        // Drain output while the browser runs so a large failure trace cannot fill the pipe.
        var log = temp.resolve("browser.log");
        var process = new ProcessBuilder("node","tests/chat-live.mjs",Integer.toString(port))
                .directory(new File("../web")).redirectErrorStream(true).redirectOutput(log.toFile()).start();
        try {
            boolean finished = process.waitFor(90, TimeUnit.SECONDS);
            String output = java.nio.file.Files.readString(log);
            assertTrue(finished, output);
            assertEquals(0, process.exitValue(), output);
        } finally {
            if (process.isAlive()) process.destroyForcibly();
        }
    }
}
