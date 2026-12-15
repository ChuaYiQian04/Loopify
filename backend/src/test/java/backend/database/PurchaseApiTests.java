package backend.database;

import org.junit.jupiter.api.*;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;

import java.util.*;
import java.util.concurrent.*;
import static org.junit.jupiter.api.Assertions.*;

class PurchaseApiTests extends ApiTestSupport {
    private static final IsolatedDatabase DATABASE = IsolatedDatabase.create(DatabaseSettings.load());
    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry properties) { configure(properties, DATABASE); }
    @AfterAll
    static void cleanup() { DATABASE.close(); }

    private String buyer, seller, other;
    private long owner, second, buyerId, desk;

    private long user(String email) {
        return jdbc.queryForObject("SELECT id FROM users WHERE email=?", Long.class, email);
    }

    @BeforeEach
    void setup() throws Exception {
        String suffix = UUID.randomUUID()+"@example.org";
        buyer = login("buyer"+suffix).get("accessToken").asString();
        seller = login("seller"+suffix).get("accessToken").asString();
        other = login("other"+suffix).get("accessToken").asString();
        owner = user("seller"+suffix);
        second = user("other"+suffix);
        buyerId = user("buyer"+suffix);
        desk = item(owner, 8);
    }

    private long item(long sellerId, int fee) throws Exception {
        jdbc.update("""
                INSERT INTO listings(seller_id,category_id,title,description,price,item_condition,city,state_region,courier_fee,listing_status)
                SELECT ?,id,'Desk','Oak',75,'GOOD','Ipoh','Perak',?,'ACTIVE' FROM categories WHERE slug='books'
                """,sellerId,fee);
        long id = jdbc.queryForObject("SELECT max(id) FROM listings",Long.class);
        jdbc.update("INSERT INTO listing_images(listing_id,storage_key,position) VALUES (?,'desk.jpg',0)", id);
        assertEquals(204, add(id,buyer));
        return id;
    }

    private int add(long id,String token) throws Exception {
        return send("cart/"+id,"PUT",token,"application/json",new byte[0]).statusCode();
    }

    private Map<String,Object> pickup(long id) {
        return Map.of("sellerId",id,"method","SELF_PICKUP","pickupLocation","Ipoh station");
    }

    private Map<String,Object> checkout(String token, Object... deliveries) throws Exception {
        var lines = new ArrayList<JsonNode>();
        for (var item : json.readTree(request("cart",null,token).body())) lines.add(item);
        return new HashMap<>(Map.of("key",UUID.randomUUID(),"items",lines,"deliveries",List.of(deliveries)));
    }

    @Test
    void splitAndReplayWithHighestShippingAndFrozenAddress() throws Exception {
        assertEquals(204,add(desk,buyer));
        assertEquals(400,add(desk,seller));
        assertEquals(401,request("cart",null,null).statusCode());
        item(owner,13);
        item(second,20);
        jdbc.update("""
                INSERT INTO addresses(user_id,label,recipient_name,phone,line1,city,state_region,postal_code)
                VALUES (?,'Home','Alex','0123456789','12 Lane','Ipoh','Perak','30000')
                """,buyerId);
        var address = json.readTree(request("users/me/addresses",null,buyer).body()).get(0);
        var payload = checkout(buyer, Map.of("sellerId",owner,"method","COURIER","addressId",address.get("id"),
                "addressUpdatedAt",address.get("updatedAt")), pickup(second));
        var response = request("checkout",payload,buyer);
        assertEquals(200,response.statusCode(),response.body());
        var orders = json.readTree(response.body());
        assertEquals(2, orders.size());
        assertEquals(163,orders.get(1).get("total").asInt());
        assertEquals(75,orders.get(0).get("total").asInt());
        assertEquals("[]",request("cart",null,buyer).body());
        assertEquals("[]",request("orders",null,other).body());
        jdbc.update("DELETE FROM addresses WHERE user_id=?",buyerId);
        assertEquals(response.body(),request("checkout",payload,buyer).body());
        payload.put("deliveries",List.of(pickup(owner),pickup(second)));
        assertEquals(409,request("checkout",payload,buyer).statusCode());
        long id = orders.get(1).get("id").asLong();
        assertEquals(900,jdbc.queryForObject("SELECT TIMESTAMPDIFF(SECOND,created_at,payment_due_at) FROM orders WHERE id=?",Integer.class,id));
        assertEquals(409,request("orders/"+id+"/cancel",Map.of(),other).statusCode());
        assertEquals(204,request("orders/"+id+"/cancel",Map.of(),buyer).statusCode());
        assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM listings WHERE seller_id=? AND listing_status='ACTIVE'",Integer.class,owner));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM listings WHERE seller_id=? AND listing_status='RESERVED'",Integer.class,second));
    }

    @Test
    void competingBuyersAndExpiry() throws Exception {
        assertEquals(204,add(desk,other));
        var a = checkout(buyer,pickup(owner));
        var b = checkout(other,pickup(owner));
        try (var pool = Executors.newFixedThreadPool(2)) {
            var first = pool.submit(() -> request("checkout",a,buyer).statusCode());
            var next = pool.submit(() -> request("checkout",b,other).statusCode());
            assertEquals(Set.of(200,409),Set.of(first.get(),next.get()));
        }
        jdbc.update("UPDATE orders SET created_at=UTC_TIMESTAMP()-INTERVAL 16 MINUTE,payment_due_at=UTC_TIMESTAMP()-INTERVAL 1 SECOND WHERE seller_id=?",owner);
        request("orders",null,buyer);
        request("orders",null,other);
        assertEquals("EXPIRED",jdbc.queryForObject("SELECT order_status FROM orders WHERE seller_id=?",String.class,owner));
        assertEquals("ACTIVE",jdbc.queryForObject("SELECT listing_status FROM listings WHERE id=?",String.class,desk));
    }

    @Test
    void staleCartAndBlocksLeaveAllItemsUntouched() throws Exception {
        long another = item(second,12);
        var payload = checkout(buyer,pickup(owner),pickup(second));
        jdbc.update("UPDATE listings SET price=90 WHERE id=?",another);
        assertEquals(409,request("checkout",payload,buyer).statusCode());
        jdbc.update("INSERT INTO user_blocks(blocker_id,blocked_id) VALUES (?,?)",second,buyerId);
        assertEquals(409,request("checkout",checkout(buyer,pickup(owner),pickup(second)),buyer).statusCode());
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM orders WHERE buyer_id=?",Integer.class,buyerId));
        assertEquals(2,json.readTree(request("cart",null,buyer).body()).size());
    }

    @Test
    void selectedLinesOnlyAndForeignAddressRejected() throws Exception {
        long extra = item(owner, 3);
        jdbc.update("""
                INSERT INTO addresses(user_id,label,recipient_name,phone,line1,city,state_region,postal_code)
                VALUES (?,'Home','Seller','0123456789','12 Lane','Ipoh','Perak','30000')
                """, owner);
        var address = json.readTree(request("users/me/addresses",null,seller).body()).get(0);
        var bad = checkout(buyer,Map.of("sellerId",owner,"method","COURIER","addressId",address.get("id"),
                "addressUpdatedAt",address.get("updatedAt")));
        assertEquals(409,request("checkout",bad,buyer).statusCode());
        var selected = checkout(buyer,pickup(owner));
        selected.put("items",List.of(json.readTree(request("cart",null,buyer).body()).get(0)));
        assertEquals(200,request("checkout",selected,buyer).statusCode());
        var left = json.readTree(request("cart",null,buyer).body());
        assertEquals(1,left.size());
        assertEquals(extra,left.get(0).get("listingId").asLong());
        assertEquals(204,send("cart/"+extra,"DELETE",buyer,"application/json",new byte[0]).statusCode());
        assertEquals("[]",request("cart",null,buyer).body());
    }

    @Test
    void incompatibleMethodsAndConcurrentRetries() throws Exception {
        jdbc.update("UPDATE listings SET allows_pickup=0 WHERE id=?",desk);
        assertEquals(400,request("checkout",checkout(buyer,pickup(owner)),buyer).statusCode());
        jdbc.update("UPDATE listings SET allows_pickup=1 WHERE id=?",desk);
        var body = checkout(buyer,pickup(owner));
        try (var pool = Executors.newFixedThreadPool(2)) {
            var a = pool.submit(() -> request("checkout",body,buyer));
            var b = pool.submit(() -> request("checkout",body,buyer));
            assertEquals(200,a.get().statusCode());
            assertEquals(a.get().body(),b.get().body());
        }
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM orders WHERE buyer_id=?",Integer.class,buyerId));
    }

    @Test
    void negotiatedPriceConsumedOnce() throws Exception {
        var path = "conversations/"+request("listings/"+desk+"/conversation",Map.of(),buyer).body()+"/offers";
        assertEquals(204,request(path,Map.of("action","PROPOSE","amount",60),buyer).statusCode());
        long offer = jdbc.queryForObject("SELECT id FROM offers WHERE listing_id=?",Long.class,desk);
        assertEquals(204,request(path,Map.of("action","ACCEPT","offerId",offer,"version",0),seller).statusCode());
        var response = request("checkout",checkout(buyer,pickup(owner)),buyer);
        assertEquals(200,response.statusCode(),response.body());
        assertEquals(60,json.readTree(response.body()).get(0).get("total").asInt());
        assertEquals("CONSUMED",jdbc.queryForObject("SELECT offer_status FROM offers WHERE id=?",String.class,offer));
    }
}
