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

    private String paymentPath() throws Exception {
        var response = request("checkout",checkout(buyer,pickup(owner)),buyer);
        assertEquals(200,response.statusCode(),response.body());
        return "orders/" + json.readTree(response.body()).get(0).get("id").asLong() + "/payments";
    }

    private JsonNode payment(String path, Object body) throws Exception {
        var response = request(path,body,buyer);
        assertEquals(200,response.statusCode(),response.body());
        return json.readTree(response.body());
    }

    private Map<String,Object> card() {
        return Map.of("key",UUID.randomUUID(),"method","SIMULATED_CARD");
    }

    @Test
    void paymentRetriesAndRefundKeepOriginalSuccess() throws Exception {
        String path = paymentPath();
        var first = card();
        assertEquals(401,request(path,null,null).statusCode());
        assertEquals(404,request(path,first,seller).statusCode());
        assertEquals(404,request(path,null,other).statusCode());
        assertEquals(400,request(path,Map.of("key",UUID.randomUUID(),"method","CASH"),buyer).statusCode());
        var started = payment(path,first);
        assertEquals(75,started.get("amount").asInt());
        assertEquals(started,payment(path,first));
        assertEquals(409,request(path,card(),buyer).statusCode());
        assertEquals(409,request(path,Map.of("key",first.get("key"),"method","SIMULATED_BANK"),buyer).statusCode());
        String result = path+"/"+started.get("reference").asString()+"/result";
        var success = Map.of("outcome","SUCCEEDED");
        var decline = Map.of("outcome","FAILED");
        assertEquals(404,request(result,success,other).statusCode());
        assertEquals("FAILED",payment(result,decline).get("status").asString());
        assertEquals(409,request(result,success,buyer).statusCode());
        var retry = payment(path,Map.of("key",UUID.randomUUID(),"method","SIMULATED_WALLET"));
        assertEquals(2,retry.get("attempt").asInt());
        String ref = path+"/"+retry.get("reference").asString();
        var paid = payment(ref+"/result",success);
        assertEquals("SUCCEEDED",paid.get("status").asString());
        assertEquals(paid,payment(ref+"/result",success));
        assertEquals(409,request(path,card(),buyer).statusCode());
        assertEquals(2,payment(path,null).size());
        assertEquals("PAID",payment("orders",null).at("/0/status").asString());
        assertEquals("PREPARING",jdbc.queryForObject("SELECT delivery_status FROM deliveries d JOIN orders o ON o.id=d.order_id WHERE buyer_id=?",String.class,buyerId));
        assertEquals("PENDING",payment(ref+"/refund",Map.of()).get("refund").asString());
        assertEquals("FAILED",payment(ref+"/refund/result",decline).get("refund").asString());
        var refunded = payment(ref+"/refund/result",success);
        assertEquals("SUCCEEDED",refunded.get("refund").asString());
        assertEquals("SUCCEEDED",refunded.get("status").asString());
        assertEquals(refunded,payment(ref+"/refund/result",success));
        assertEquals("REFUNDED",payment("orders",null).at("/0/status").asString());
        assertEquals("SOLD",jdbc.queryForObject("SELECT listing_status FROM listings WHERE id=?",String.class,desk));
        assertEquals(4,jdbc.queryForObject("SELECT COUNT(*) FROM order_status_history h JOIN orders o ON o.id=h.order_id WHERE buyer_id=?",Integer.class,buyerId));
    }

    @Test
    void failedRefundStaysInPendingOrdersUntilSuccessfulRetry() throws Exception {
        String admin = adminLogin(UUID.randomUUID() + "@example.org");
        String pending = "admin/records/orders?status=REFUND_PENDING";
        int before = json.readTree(request("admin/overview", null, admin).body()).get("pendingRefunds").asInt();
        String path = paymentPath();
        var attempt = payment(path, card());
        String reference = path + "/" + attempt.get("reference").asString();
        var success = Map.of("outcome", "SUCCEEDED");
        payment(reference + "/result", success);
        payment(reference + "/refund", Map.of());
        payment(reference + "/refund/result", Map.of("outcome", "FAILED"));

        var overview = json.readTree(request("admin/overview", null, admin).body());
        assertEquals(before + 1, overview.get("pendingRefunds").asInt());
        var orders = json.readTree(request(pending, null, admin).body());
        assertEquals("orders/" + orders.at("/items/0/id").asLong() + "/payments", path);

        payment(reference + "/refund/result", success);
        var updated = json.readTree(request("admin/overview", null, admin).body());
        assertEquals(before, updated.get("pendingRefunds").asInt());
    }

    @Test
    void expiryCancelsInFlightPaymentAndRejectsLateSuccess() throws Exception {
        String path = paymentPath();
        var attempt = payment(path,card());
        jdbc.update("UPDATE orders SET created_at=UTC_TIMESTAMP()-INTERVAL 16 MINUTE,payment_due_at=UTC_TIMESTAMP()-INTERVAL 1 SECOND WHERE buyer_id=?",buyerId);
        var result = path+"/"+attempt.get("reference").asString()+"/result";
        assertEquals(409,request(result,Map.of("outcome","SUCCEEDED"),buyer).statusCode());
        assertEquals("CANCELLED",payment(path,null).at("/0/status").asString());
        assertEquals("EXPIRED",payment("orders",null).at("/0/status").asString());
        assertEquals("ACTIVE",jdbc.queryForObject("SELECT listing_status FROM listings WHERE id=?",String.class,desk));
    }

    @Test
    void losingOneReservationRollsBackEverySale() throws Exception {
        long secondItem = item(owner,5);
        String path = paymentPath();
        var attempt = payment(path,card());
        jdbc.update("UPDATE listings SET listing_status='ACTIVE',reserved_order_id=NULL,reservation_expires_at=NULL WHERE id=?",secondItem);
        var result = path+"/"+attempt.get("reference").asString()+"/result";
        assertEquals(409,request(result,Map.of("outcome","SUCCEEDED"),buyer).statusCode());
        assertEquals("INITIATED",payment(path,null).at("/0/status").asString());
        assertEquals("RESERVED",jdbc.queryForObject("SELECT listing_status FROM listings WHERE id=?",String.class,desk));
    }

    @Test
    void paymentAndCancellationHaveOneWinner() throws Exception {
        String path = paymentPath();
        var attempt = payment(path,card());
        String result = path+"/"+attempt.get("reference").asString()+"/result";
        try (var pool = Executors.newFixedThreadPool(2)) {
            var pay = pool.submit(() -> request(result,Map.of("outcome","SUCCEEDED"),buyer).statusCode());
            var cancel = pool.submit(() -> request(path.replace("/payments","/cancel"),Map.of(),buyer).statusCode());
            boolean paid = pay.get()==200;
            assertEquals(paid ? 409 : 204,cancel.get());
            assertEquals(paid ? 200 : 409,pay.get());
            assertEquals(paid ? "SUCCEEDED" : "CANCELLED",payment(path,null).at("/0/status").asString());
            assertEquals(paid ? "SOLD" : "ACTIVE",jdbc.queryForObject("SELECT listing_status FROM listings WHERE id=?",String.class,desk));
        }
    }

    @Test
    void independentSellerPaymentsAndNoRefundAfterDispatch() throws Exception {
        item(second,8);
        var placed = payment("checkout",checkout(buyer,pickup(owner),pickup(second)));
        long first = placed.at("/0/id").asLong();
        long next = placed.at("/1/id").asLong();
        String firstPath = "orders/"+first+"/payments";
        String nextPath = "orders/"+next+"/payments";
        String firstRef = payment(firstPath,card()).get("reference").asString();
        String nextRef = payment(nextPath,card()).get("reference").asString();
        var success = Map.of("outcome","SUCCEEDED");
        assertEquals(404,request(nextPath+"/"+firstRef+"/result",success,buyer).statusCode());
        payment(firstPath+"/"+firstRef+"/result",success);
        payment(nextPath+"/"+nextRef+"/result",Map.of("outcome","FAILED"));
        var orders = payment("orders",null);
        assertEquals("PAID",orders.at("/0/status").asString());
        assertEquals("PENDING_PAYMENT",orders.at("/1/status").asString());
        jdbc.update("UPDATE deliveries SET delivery_status='READY_FOR_PICKUP',ready_at=UTC_TIMESTAMP(6) WHERE order_id=?",first);
        assertEquals(409,request(firstPath+"/"+firstRef+"/refund",Map.of(),buyer).statusCode());
        assertEquals("NONE",payment(firstPath,null).at("/0/refund").asString());
    }

    @Test
    void concurrentResultsProduceOneDelivery() throws Exception {
        String path = paymentPath();
        String result = path+"/"+payment(path,card()).get("reference").asString()+"/result";
        try (var pool = Executors.newFixedThreadPool(2)) {
            Callable<JsonNode> complete = () -> payment(result,Map.of("outcome","SUCCEEDED"));
            var first = pool.submit(complete);
            var second = pool.submit(complete);
            assertEquals(first.get(),second.get());
        }
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM deliveries d JOIN orders o ON o.id=d.order_id WHERE buyer_id=?",Integer.class,buyerId));
        assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM order_status_history h JOIN orders o ON o.id=h.order_id WHERE buyer_id=?",Integer.class,buyerId));
    }

    private String payOrder(String path) throws Exception {
        String reference = path + "/" + payment(path, card()).get("reference").asString();
        payment(reference + "/result", Map.of("outcome", "SUCCEEDED"));
        return reference;
    }

    private JsonNode sales() throws Exception {
        var response = request("orders/sales", null, seller);
        assertEquals(200, response.statusCode());
        return json.readTree(response.body());
    }

    @Test
    void onlyParticipantsCanReviewOnceAfterCompletion() throws Exception {
        String path = paymentPath();
        String order = path.replace("/payments", "");
        String endpoint = order + "/reviews";
        var input = Map.of("rating", 5, "comment", "  Great seller  ");
        assertEquals(401, request(endpoint, input, null).statusCode());
        assertEquals(409, request(endpoint, input, buyer).statusCode());
        payOrder(path);
        assertEquals(204, request(order + "/ready", Map.of(), seller).statusCode());
        assertEquals(409, request(endpoint, input, seller).statusCode());
        assertEquals(204, request(order + "/confirm", Map.of(), buyer).statusCode());
        assertEquals(404, request(endpoint, input, other).statusCode());
        for (Number invalid : List.of(0, 6, 2.5))
            assertEquals(400, request(endpoint, Map.of("rating", invalid), buyer).statusCode());
        assertEquals(400, request(endpoint, Map.of("rating", 3, "comment", "x".repeat(2001)), buyer).statusCode());

        try (var pool = Executors.newFixedThreadPool(2)) {
            Callable<Integer> submit = () -> request(endpoint, input, buyer).statusCode();
            var first = pool.submit(submit);
            var second = pool.submit(submit);
            assertEquals(Set.of(201,409), Set.of(first.get(), second.get()));
        }
        assertEquals(201, request(endpoint, Map.of("rating", 4), seller).statusCode());
        var alerts = json.readTree(request("notifications",null,buyer).body());
        assertEquals(5,alerts.get("unread").asInt());
        assertEquals("REVIEW",alerts.at("/items/0/type").asString());
        assertEquals("ORDER",alerts.at("/items/1/type").asString());
        assertEquals("DELIVERY",alerts.at("/items/2/type").asString());
        assertEquals("PAYMENT",alerts.at("/items/3/type").asString());
        assertEquals("PURCHASES",alerts.at("/items/0/destination").asString());
        assertEquals("SALES",json.readTree(request("notifications",null,seller).body()).at("/items/0/destination").asString());
        assertEquals(4, sales().at("/0/myReview/rating").asInt());
        assertEquals("Great seller", sales().at("/0/receivedReview/comment").asString());
        assertEquals(4, payment("orders",null).at("/0/receivedReview/rating").asInt());

        var profile = json.readTree(request("reviews/" + owner, null, null).body());
        assertEquals(1, profile.get("count").asInt());
        assertEquals(5, profile.get("average").asDouble());
        assertFalse(profile.at("/recent/0/createdAt").isMissingNode());
        assertFalse(profile.at("/recent/0").has("orderId"));
        jdbc.update("UPDATE reviews SET moderation_status='HIDDEN' WHERE reviewee_id=?", owner);
        var hidden = json.readTree(request("reviews/" + owner, null, null).body());
        assertEquals(0, hidden.get("count").asInt());
        assertTrue(hidden.get("average").isNull());
        assertEquals(0, hidden.get("recent").size());
        assertTrue(sales().at("/0/receivedReview").isNull());
        assertTrue(payment("orders",null).at("/0/reviewed").asBoolean());
        assertEquals(409, request(endpoint, input, buyer).statusCode());
    }

    @Test
    void pickupRequiresPaymentSellerReadinessAndBuyerConfirmation() throws Exception {
        String path = paymentPath();
        String order = path.replace("/payments", "");
        String ready = order + "/ready";
        String confirm = order + "/confirm";
        assertEquals(401, request("orders/sales", null, null).statusCode());
        assertEquals(0, sales().size());
        assertEquals(409, request(ready, Map.of(), seller).statusCode());
        String reference = payOrder(path);
        assertEquals("PREPARING", sales().at("/0/delivery/status").asString());
        assertEquals("[]", request("orders/sales", null, other).body());
        assertEquals(404, request(ready, Map.of(), buyer).statusCode());
        assertEquals(404, request(ready, Map.of(), other).statusCode());
        assertEquals(409, request(confirm, Map.of(), buyer).statusCode());
        assertEquals(409, request(order+"/ship", Map.of("courier","Test","tracking","123"), seller).statusCode());
        assertEquals(204, request(ready, Map.of(), seller).statusCode());
        assertEquals(204, request(ready, Map.of(), seller).statusCode());
        assertEquals(409, request(reference+"/refund", Map.of(), buyer).statusCode());
        assertEquals(404, request(confirm, Map.of(), seller).statusCode());
        assertEquals(404, request(confirm, Map.of(), other).statusCode());
        assertEquals("READY_FOR_PICKUP", payment("orders",null).at("/0/delivery/status").asString());
        assertEquals(204, request(confirm, Map.of(), buyer).statusCode());
        assertEquals(204, request(confirm, Map.of(), buyer).statusCode());
        var result = sales().get(0);
        assertEquals("COMPLETED", result.get("status").asString());
        assertEquals("COLLECTED", result.at("/delivery/status").asString());
        assertEquals(result.get("completedAt"), result.at("/delivery/confirmedAt"));
        assertTrue(result.at("/delivery/shippedAt").isNull());
        assertEquals(List.of(owner,buyerId), jdbc.queryForList("""
                SELECT h.actor_id FROM order_status_history h JOIN orders o ON o.id=h.order_id
                WHERE o.buyer_id=? AND h.sequence_no>=3 ORDER BY h.sequence_no
                """,Long.class,buyerId));
    }

    @Test
    void courierTrackingAndPrivateDeliverySnapshot() throws Exception {
        jdbc.update("""
                INSERT INTO addresses(user_id,label,recipient_name,phone,line1,city,state_region,postal_code)
                VALUES (?,'Home','Alex','0123456789','12 Lane','Ipoh','Perak','30000')
                """,buyerId);
        var address = payment("users/me/addresses", null).get(0);
        var delivery = Map.of("sellerId",owner,"method","COURIER","addressId",address.get("id"),
                "addressUpdatedAt",address.get("updatedAt"));
        String order = "orders/" + payment("checkout",checkout(buyer,delivery)).at("/0/id").asLong();
        payOrder(order+"/payments");
        assertEquals("0123456789", sales().at("/0/phone").asString());
        assertTrue(sales().at("/0/destination").asString().contains("12 Lane"));
        assertEquals(409,request(order+"/ready",Map.of(),seller).statusCode());
        assertEquals(400,request(order+"/ship",Map.of("courier"," ","tracking","1"),seller).statusCode());
        assertEquals(400,request(order+"/ship",Map.of("courier","Local"),seller).statusCode());
        var shipping = Map.of("courier","Local","tracking"," MY123 ");
        assertEquals(204,request(order+"/ship",shipping,seller).statusCode());
        assertEquals(204,request(order+"/ship",shipping,seller).statusCode());
        assertEquals(409,request(order+"/ship",Map.of("courier","Local","tracking","2"),seller).statusCode());
        assertEquals("MY123",payment("orders",null).at("/0/delivery/tracking").asString());
        assertEquals(204,request(order+"/confirm",Map.of(),buyer).statusCode());
        var done = sales().get(0);
        assertEquals("DELIVERED",done.at("/delivery/status").asString());
        assertTrue(done.get("destination").isNull());
        assertTrue(done.get("phone").isNull());
        assertTrue(done.get("recipient").isNull());
    }

    @Test
    void refundAndDispatchCannotBothSucceed() throws Exception {
        String path = paymentPath();
        String reference = payOrder(path);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var ready = pool.submit(() -> request(path.replace("/payments","/ready"),Map.of(),seller).statusCode());
            var refund = pool.submit(() -> request(reference+"/refund",Map.of(),buyer).statusCode());
            boolean dispatched = ready.get()==204;
            assertEquals(dispatched ? 409 : 200,refund.get());
            assertEquals(dispatched ? 204 : 409,ready.get());
            assertEquals(dispatched ? "READY_FOR_PICKUP" : "CANCELLED",sales().at("/0/delivery/status").asString());
            assertEquals(dispatched ? "FULFILLING" : "REFUND_PENDING",sales().at("/0/status").asString());
        }
    }
}
