package backend.database;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class MarketplaceApiTests extends ApiTestSupport {
    private static final IsolatedDatabase DATABASE = IsolatedDatabase.create(DatabaseSettings.load());

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry properties) {
        configure(properties, DATABASE);
    }

    @AfterAll
    static void cleanup() { DATABASE.close(); }

    @Test
    void marketplaceShowsOnlyPublicItemsAndKeepsActivityPrivate() throws Exception {
        var seller = register("seller@example.org").get("id").asLong();
        var token = login("buyer@example.org").get("accessToken").asString();
        var other = login("other@example.org").get("accessToken").asString();
        jdbc.update("insert into categories(name, slug) values ('Books','books')");
        jdbc.update("""
                insert into listings(seller_id,category_id,title,description,price,item_condition,city,
                  state_region,courier_fee,listing_status)
                select ?, id, 'Guide', 'Java', 24.50, 'LIKE_NEW', 'Ipoh', 'Perak', 0, 'ACTIVE' from categories
                """, seller);
        long id = jdbc.queryForObject("select id from listings", Long.class);
        jdbc.update("insert into listing_images(listing_id,storage_key,position) values (?, 'cover.jpg', 0)", id);
        var data = json.readTree(request("listings?q=java%20guide&condition=Like%20new&category=books&min=24", null, null).body());
        assertEquals(1, data.path("total").asInt());
        assertEquals("cover.jpg", data.get("categories").get(0).get("cover").asString());
        assertFalse(data.toString().contains("example.org"));
        assertEquals(0, json.readTree(request("listings?max=24", null, null).body()).get("total").asInt());
        var guest = request("listings?section=Recently%20viewed&recent=" + id + ",99999", null, null);
        assertEquals(1, json.readTree(guest.body()).get("total").asInt());
        String path = "listings/" + id;
        var save = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/" + path + "/favourite"))
                .PUT(HttpRequest.BodyPublishers.noBody());
        var handler = HttpResponse.BodyHandlers.ofString();
        assertEquals(401, client.send(save.build(), handler).statusCode());
        save.header("Authorization", "Bearer " + token);
        assertEquals(204, client.send(save.build(), handler).statusCode());
        assertEquals(204, client.send(save.build(), handler).statusCode());
        assertEquals(204, request(path + "/views", Map.of(), token).statusCode());
        for (String section : List.of("Favourites", "Recently%20viewed")) {
            String url = "listings?section=" + section;
            assertEquals(1, json.readTree(request(url, null, token).body()).get("total").asInt());
            assertEquals(0, json.readTree(request(url, null, other).body()).get("total").asInt());
        }
        assertEquals(204, client.send(save.copy().DELETE().build(), handler).statusCode());
        assertEquals(0, json.readTree(request("listings", null, token).body()).get("savedCount").asInt());
        jdbc.update("update listings set moderation_status='HIDDEN'");
        assertEquals(404, client.send(save.build(), handler).statusCode());
        var hidden = json.readTree(request("listings", null, null).body());
        assertEquals(0, hidden.get("total").asInt());
        assertTrue(hidden.get("cities").isEmpty());
        assertTrue(hidden.get("categories").isEmpty());
    }
}
