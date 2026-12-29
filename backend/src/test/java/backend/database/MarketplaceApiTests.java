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

    @org.junit.jupiter.api.io.TempDir static java.nio.file.Path directory;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry properties) {
        configure(properties, DATABASE);
        properties.add("app.media.directory", () -> directory.toString());
    }

    @AfterAll
    static void cleanup() { DATABASE.close(); }

    @Test
    void catalogueReturnsTenListingsThenTheRemainingListing() throws Exception {
        long seller = register("pagination@example.org").get("id").asLong();
        try {
            for (int i = 1; i <= 11; i++) {
                jdbc.update("""
                        INSERT INTO listings(seller_id,category_id,title,description,price,item_condition,
                          city,state_region,courier_fee,listing_status)
                        SELECT ?,id,?,'Used book',?,'GOOD','Ipoh','Perak',0,'ACTIVE'
                        FROM categories WHERE slug='books'
                        """, seller, "Book " + i, 30 + i);
            }
            String path = "listings?seller=" + seller + "&sort=1&page=";
            var first = json.readTree(request(path + 1, null, null).body());
            var second = json.readTree(request(path + 2, null, null).body());
            assertEquals(11, first.get("total").asInt());
            assertEquals(2, first.get("pages").asInt());
            assertEquals(10, first.get("items").size());
            assertEquals("Book 10", first.at("/items/9/title").asString());
            assertEquals(1, second.get("items").size());
            assertEquals("Book 11", second.at("/items/0/title").asString());
        } finally {
            jdbc.update("DELETE FROM listings WHERE seller_id=?", seller);
        }
    }

    @Test
    void marketplaceShowsOnlyPublicItemsAndKeepsActivityPrivate() throws Exception {
        var seller = register("seller@example.org").get("id").asLong();
        jdbc.update("update users set phone='0123456789', bio='Book collector' where id=?",seller);
        var token = login("buyer@example.org").get("accessToken").asString();
        var other = login("other@example.org").get("accessToken").asString();
        jdbc.update("""
                insert into listings(seller_id,category_id,title,description,price,item_condition,city,
                  state_region,courier_fee,listing_status)
                select ?, id, 'Guide', 'Java', 24.50, 'LIKE_NEW', 'Ipoh', 'Perak', 0, 'ACTIVE' from categories where slug='books'
                """, seller);
        long id = jdbc.queryForObject("select id from listings where title='Guide'", Long.class);
        jdbc.update("insert into listing_images(listing_id,storage_key,position) values (?, 'cover.jpg', 0)", id);
        var data = json.readTree(request("listings?q=java%20guide&condition=Like%20new&category=books&min=24", null, null).body());
        assertEquals(1, data.path("total").asInt());
        assertEquals("cover.jpg", data.get("categories").get(0).get("cover").asString());
        assertFalse(data.toString().contains("example.org"));
        assertFalse(data.toString().contains("0123456789"));
        assertEquals("Book collector",data.get("items").get(0).get("sellerBio").asString());
        assertEquals(1,json.readTree(request("listings?seller="+seller,null,null).body()).get("total").asInt());
        assertEquals(0,json.readTree(request("listings?seller=0",null,null).body()).get("total").asInt());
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
        var profile = json.readTree(request("listings?seller="+seller+"&q=missing",null,null).body());
        assertEquals(1, profile.get("sellerProfile").get("active").asInt());
        assertFalse(profile.toString().contains("0123456789"));
        var shared = json.readTree(request("listings?sort=popular&listing="+id,null,null).body());
        assertEquals(1, shared.get("items").get(0).get("views").asInt());
        assertEquals(0, json.readTree(request("listings?listing=0",null,null).body()).get("total").asInt());
        for (String section : List.of("Favourites", "Recently%20viewed")) {
            String url = "listings?section=" + section;
            assertEquals(1, json.readTree(request(url, null, token).body()).get("total").asInt());
            assertEquals(0, json.readTree(request(url, null, other).body()).get("total").asInt());
        }
        assertEquals(204, client.send(save.copy().DELETE().build(), handler).statusCode());
        assertEquals(0, json.readTree(request("listings", null, token).body()).get("savedCount").asInt());
        jdbc.update("update listings set moderation_status='HIDDEN' where title='Guide'");
        assertEquals(404, client.send(save.build(), handler).statusCode());
        var hidden = json.readTree(request("listings", null, null).body());
        assertEquals(0, hidden.get("total").asInt());
        assertEquals(0, json.readTree(request("listings?listing="+id,null,null).body()).get("total").asInt());
        assertTrue(hidden.get("cities").isEmpty());
        assertTrue(hidden.get("categories").isEmpty());
    }

    private HttpResponse<String> submit(String token, String path, Map<String,Object> fields, byte[]... images) throws Exception {
        var bytes = new java.io.ByteArrayOutputStream();
        bytes.write("--boundary\r\nContent-Disposition: form-data; name=\"listing\"\r\nContent-Type: application/json\r\n\r\n".getBytes());
        bytes.write(json.writeValueAsBytes(fields));
        for (var image : images) {
            bytes.write(("\r\n--boundary\r\nContent-Disposition: form-data; name=\"photos\"; filename=\"photo.png\""
                    + "\r\nContent-Type: image/png\r\n\r\n").getBytes());
            bytes.write(image);
        }
        bytes.write("\r\n--boundary--\r\n".getBytes());
        return send(path, path.equals("listings") ? "POST" : "PUT", token,
                "multipart/form-data; boundary=boundary", bytes.toByteArray());
    }

    @Test
    void categoriesRequireAdminAndRespectInactiveParents() throws Exception {
        var token = login("manager@example.org").get("accessToken").asString();
        String path = "admin/categories";
        var body = json.writeValueAsBytes(Map.of("name","Music","active",true,"version",0));
        assertEquals(403, send(path,"POST",token,"application/json",body).statusCode());
        token = adminLogin("category-admin@example.org");
        assertEquals(201, send(path,"POST",token,"application/json",body).statusCode());
        long id = jdbc.queryForObject("select id from categories where slug='music'", Long.class);
        var child = json.writeValueAsBytes(Map.of("name","Pianos","active",true,"version",0,"parentId",id));
        assertEquals(201, send(path,"POST",token,"application/json",child).statusCode());
        assertTrue(request("categories", null, null).body().contains("Pianos"));
        var seller = login("pianos@example.org").get("accessToken").asString();
        jdbc.update("""
                INSERT INTO listings(seller_id,category_id,title,description,price,item_condition,city,state_region,courier_fee,listing_status)
                SELECT u.id,c.id,'Piano','Upright',75,'GOOD','Ipoh','Perak',0,'ACTIVE' FROM users u CROSS JOIN categories c
                WHERE u.email='pianos@example.org' AND c.slug='pianos'
                """);
        var off = json.writeValueAsBytes(Map.of("name","Music","active",false,"version",0));
        assertEquals(204, send(path+"/"+id,"PUT",token,"application/json",off).statusCode());
        assertEquals(409, send(path+"/"+id,"PUT",token,"application/json",off).statusCode());
        assertFalse(request("categories", null, null).body().contains("Pianos"));
        assertEquals("1",request("notifications/unread",null,seller).body());
        assertEquals("ADMIN",json.readTree(request("notifications",null,seller).body()).at("/items/0/type").asString());
        assertTrue(request(path,null,token).body().contains("Pianos"));
    }

    @Test
    void sellerCanPublishEditPauseAndRemoveWithPrivateDraftPhotos() throws Exception {
        var token = login("owner@example.org").get("accessToken").asString();
        var other = login("outsider@example.org").get("accessToken").asString();
        var fields = new java.util.HashMap<String,Object>();
        fields.put("title","Office table");
        fields.put("description","Wood");
        fields.put("price",45.50);
        fields.put("condition","GOOD");
        fields.put("categoryId",jdbc.queryForObject("select id from categories where slug='furniture'",Long.class));
        fields.put("city","Ipoh");
        fields.put("stateRegion","Perak");
        fields.put("courierFee",0);
        fields.put("retained",List.of());
        fields.put("status","ACTIVE");
        fields.put("version",0);
        fields.put("courier",false);
        fields.put("pickup",true);
        assertEquals(400,submit(token,"listings",fields).statusCode());
        fields.put("status","DRAFT");
        var output = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(10,10,1),"png",output);
        byte[] photo = output.toByteArray();
        assertEquals(400,submit(token,"listings",fields,photo,new byte[]{1,2,3}).statusCode());
        try (var files = java.nio.file.Files.list(directory)) {
            assertEquals(0,files.count());
        }
        var creation = submit(token,"listings",fields,photo,photo);
        assertEquals(201,creation.statusCode(),creation.body());
        var path = "listings/" + creation.body();
        var mine = json.readTree(request("users/me/listings",null,token).body()).get(0);
        assertEquals(2,mine.get("images").size());
        var key = mine.get("images").get(0).asString();
        assertEquals(404,request("media/"+key,null,null).statusCode());
        assertEquals(404,request("media/"+key,null,other).statusCode());
        assertEquals(200,request("media/"+key,null,token).statusCode());
        fields.put("retained",List.of(key));
        fields.put("status","ACTIVE");
        assertEquals(404,submit(other,path,fields).statusCode());
        assertEquals(200,submit(token,path,fields).statusCode());
        assertEquals(409,submit(token,path,fields).statusCode());
        assertEquals(200,request("media/"+key,null,null).statusCode());
        assertTrue(request("listings?category=home-living",null,null).body().contains("Office table"));
        assertEquals(1,json.readTree(request(path+"/photos",null,null).body()).size());
        fields.put("version",1);
        var originalCategory = fields.put("categoryId", jdbc.queryForObject("select id from categories where slug='books'",Long.class));
        assertEquals(400,submit(token,path,fields).statusCode());
        fields.put("categoryId",originalCategory);
        fields.put("status","INACTIVE");
        fields.put("price",50);
        assertEquals(200,submit(token,path,fields).statusCode());
        assertEquals(404,request("media/"+key,null,null).statusCode());
        assertEquals(404,send(path+"?version=2","DELETE",other,"application/json",new byte[0]).statusCode());
        assertEquals(204,send(path+"?version=2","DELETE",token,"application/json",new byte[0]).statusCode());
        assertTrue(json.readTree(request("users/me/listings",null,token).body()).isEmpty());
        fields.put("version",0);
        fields.put("status","ACTIVE");
        fields.put("retained",List.of());
        var sold = submit(token,"listings",fields,photo);
        assertEquals(201,sold.statusCode());
        jdbc.update("UPDATE listings SET listing_status='SOLD', sold_at=UTC_TIMESTAMP() WHERE id=?", Long.valueOf(sold.body()));
        assertEquals(409,submit(token,"listings/"+sold.body(),fields,photo).statusCode());
        assertEquals(409,send("listings/"+sold.body()+"?version=0","DELETE",token,"application/json",new byte[0]).statusCode());
    }
}
