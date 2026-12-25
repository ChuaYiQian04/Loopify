package backend.database;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

@EnabledIfEnvironmentVariable(named = "LOOPIFY_MOBILE_BROWSER", matches = "true")
class MobileBrowserTests extends ApiTestSupport {
    private static final IsolatedDatabase DATABASE = IsolatedDatabase.create(DatabaseSettings.load());
    @TempDir static Path media;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry properties) {
        configure(properties, DATABASE);
        properties.add("app.media.directory", () -> media.toString());
    }

    @AfterAll
    static void cleanup() {
        DATABASE.close();
    }

    @Test
    void shopFromPhone(@TempDir Path temp) throws Exception {
        register("seller@example.org");
        jdbc.update("""
                INSERT INTO listings(seller_id,category_id,title,description,price,item_condition,city,state_region,courier_fee,listing_status)
                SELECT u.id,c.id,'Oak writing desk','Solid wood',250,'GOOD','Ipoh','Perak',0,'ACTIVE'
                FROM users u CROSS JOIN categories c WHERE u.email='seller@example.org' AND c.slug='furniture'
                """);
        register("second@example.org");
        jdbc.update("""
                INSERT INTO listings(seller_id,category_id,title,description,price,item_condition,city,state_region,courier_fee,listing_status)
                SELECT u.id,c.id,i.title,'Used furniture',i.price,'GOOD','Ipoh','Perak',i.fee,'ACTIVE'
                FROM users u JOIN (
                    SELECT 'seller@example.org' email,'Desk lamp' title,10 price,5 fee
                    UNION ALL SELECT 'seller@example.org','Folding chair',20,8
                    UNION ALL SELECT 'second@example.org','Side table',30,4
                ) i ON u.email=i.email CROSS JOIN categories c WHERE c.slug='furniture'
                """);
        jdbc.update("INSERT INTO listing_images(listing_id, storage_key, position) SELECT id,CONCAT('item-',id,'.jpg'),0 FROM listings");
        Path log = temp.resolve("browser.log");
        var process = new ProcessBuilder("node", "tests/mobile-live.mjs", Integer.toString(port))
                .directory(new File("../web")).redirectErrorStream(true).redirectOutput(log.toFile()).start();
        try {
            assertTrue(process.waitFor(120, TimeUnit.SECONDS), "Mobile browser timed out");
            assertEquals(0, process.exitValue(), Files.readString(log));
        } finally {
            if (process.isAlive()) process.destroyForcibly();
        }
    }
}
