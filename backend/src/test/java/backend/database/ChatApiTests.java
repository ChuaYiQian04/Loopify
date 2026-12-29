package backend.database;

import org.junit.jupiter.api.*;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;

import java.net.URI;
import java.net.http.WebSocket;
import java.util.*;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;

class ChatApiTests extends ApiTestSupport {
    private static final IsolatedDatabase DATABASE = IsolatedDatabase.create(DatabaseSettings.load());
    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry properties) { configure(properties,DATABASE); }
    @AfterAll
    static void cleanup() { DATABASE.close(); }

    private String buyer, seller, other, path;
    private long listing;

    @BeforeEach
    void setup() throws Exception {
        String suffix = UUID.randomUUID()+"@example.org";
        buyer = login("buyer"+suffix).get("accessToken").asString();
        seller = login("seller"+suffix).get("accessToken").asString();
        other = login("other"+suffix).get("accessToken").asString();
        jdbc.update("""
                INSERT INTO listings(seller_id,category_id,title,description,price,item_condition,city,state_region,courier_fee,listing_status)
                SELECT u.id,c.id,'Desk','Oak',75,'GOOD','Ipoh','Perak',0,'ACTIVE' FROM users u CROSS JOIN categories c
                WHERE u.email=? AND c.slug='books'
                ""","seller"+suffix);
        listing = jdbc.queryForObject("SELECT max(id) FROM listings",Long.class);
        var start = request("listings/"+listing+"/conversation", Map.of(),buyer);
        assertEquals(200,start.statusCode(),start.body());
        path = "conversations/"+start.body();
    }

    private JsonNode thread(String token) throws Exception {
        var response = request(path,null,token);
        assertEquals(200,response.statusCode(),response.body());
        return json.readTree(response.body());
    }

    private int put(String suffix, String method, Object body, String token) throws Exception {
        return send(path+suffix,method,token,"application/json",json.writeValueAsBytes(body)).statusCode();
    }

    @Test
    void notificationsArePrivatePagedAndIndependentOfMessageReceipts() throws Exception {
        assertEquals(401, request("notifications", null, null).statusCode());
        var input = Map.of("key",UUID.randomUUID(),"body","Private message text");
        for (int i=0; i<2; i++)
            assertEquals(204, request(path+"/messages",input,buyer).statusCode());
        assertEquals("0",request("notifications/unread",null,buyer).body());
        assertEquals("1",request("notifications/unread",null,seller).body());
        var response = request("notifications",null,seller);
        assertEquals(200,response.statusCode(),response.body());
        assertFalse(response.body().contains("Private message text"));
        var item = json.readTree(response.body()).at("/items/0");
        assertEquals("MESSAGE",item.get("type").asString());
        assertEquals(path,"conversations/"+item.get("target").asLong());
        String read = "notifications/"+item.get("id").asLong()+"/read";
        assertEquals(404,request(read,Map.of(),other).statusCode());
        assertEquals(204,request(read,Map.of(),seller).statusCode());
        assertEquals(204,request(read,Map.of(),seller).statusCode());
        assertEquals("0",request("notifications/unread",null,seller).body());
        assertEquals(1,thread(seller).at("/conversation/unread").asInt());
        for (int i=0;i<20;i++)
            assertEquals(204,request(path+"/messages",Map.of("key",UUID.randomUUID(),"body","More"),buyer).statusCode());
        var page = json.readTree(request("notifications",null,seller).body());
        assertTrue(page.get("more").asBoolean());
        assertEquals(20,page.get("items").size());
        var older = json.readTree(request("notifications?before="+page.at("/items/19/id").asLong(),null,seller).body());
        assertEquals(1,older.get("items").size());
        assertEquals(item.get("id"),older.at("/items/0/id"));
        assertFalse(older.at("/items/0/readAt").isNull());
        assertEquals(204,request("notifications/read-all",Map.of(),buyer).statusCode());
        assertEquals("20",request("notifications/unread",null,seller).body());
        assertEquals(204,request("notifications/read-all",Map.of(),seller).statusCode());
        assertEquals("0",request("notifications/unread",null,seller).body());
    }

    @Test
    void privateMessagesReadMarkersAndBlocks() throws Exception {
        var start = "listings/"+listing+"/conversation";
        assertEquals(path,"conversations/"+request(start,Map.of(),buyer).body());
        assertEquals(400,request(start,Map.of(),seller).statusCode());
        assertEquals(401,request(path,null,null).statusCode());
        assertEquals(404,request(path,null,other).statusCode());
        var body = Map.of("key",UUID.randomUUID(),"body","Available?");
        assertEquals(404,request(path+"/messages",body,other).statusCode());
        assertEquals(204,request(path+"/messages",body,buyer).statusCode());
        assertEquals(204,request(path+"/messages",body,buyer).statusCode());
        assertEquals(409,request(path+"/messages",Map.of("key",body.get("key"),"body","Changed"),buyer).statusCode());
        var first = thread(seller);
        assertEquals(1,first.get("events").size());
        assertEquals(1,first.at("/conversation/unread").asInt());
        var read = Map.of("through",first.at("/conversation/updatedAt").asString());
        assertEquals(204,request(path+"/messages",Map.of("key",UUID.randomUUID(),"body","Please?"),buyer).statusCode());
        assertEquals(204,put("/read","PUT",read,seller));
        assertEquals(1,thread(seller).at("/conversation/unread").asInt());
        assertEquals(2,thread(seller).get("events").size());
        assertFalse(thread(buyer).at("/conversation/seenThrough").isNull());
        assertEquals(404,put("/block","PUT",Map.of(),other));
        assertEquals(204,put("/block","PUT",Map.of(),seller));
        assertEquals(403,request(path+"/messages",body,buyer).statusCode());
        assertEquals(403,request(path+"/offers",Map.of("action","PROPOSE","amount",20),buyer).statusCode());
        assertTrue(thread(buyer).at("/conversation/blockedMe").asBoolean());
        assertEquals(204,put("/block","DELETE",Map.of(),seller));
        assertEquals(204,request(path+"/messages",Map.of("key",UUID.randomUUID(),"body","Yes"),seller).statusCode());
    }

    private String moderator() throws Exception {
        return adminLogin(UUID.randomUUID()+"@example.org");
    }

    @Test
    void privateReportsRequireAnAssignedModeratorAndLeaveAnAuditTrail() throws Exception {
        String admin = moderator(), another = moderator();
        var input = Map.of("listingId",listing,"reason","SCAM","details","Misleading price");
        assertEquals(401,request("reports",input,null).statusCode());
        assertEquals(400,request("reports",input,seller).statusCode());
        assertEquals(400,request("reports",Map.of("reason","SCAM","details","Missing target"),buyer).statusCode());
        assertEquals(201,request("reports",input,buyer).statusCode());
        assertEquals(409,request("reports",input,buyer).statusCode());
        assertEquals("[]",request("reports",null,seller).body());
        assertEquals(403,request("admin/reports",null,buyer).statusCode());
        var report = json.readTree(request("reports",null,buyer).body()).get(0);
        long id = report.get("id").asLong();
        String decision = "admin/reports/"+id+"/decision";
        var hide = Map.of("action","HIDE_LISTING","note","Private evidence","version",1);
        var claim = Map.of("action","CLAIM","version",0);
        assertEquals(403,request(decision,claim,buyer).statusCode());
        assertEquals(409,request(decision,hide,admin).statusCode());
        assertEquals(204,request(decision,claim,admin).statusCode());
        assertEquals(409,request(decision,claim,another).statusCode());
        assertEquals(403,request(decision,hide,another).statusCode());
        assertEquals(400,request(decision,Map.of("action","RESOLVE","version",1),admin).statusCode());
        assertEquals(204,request(decision,hide,admin).statusCode());
        assertEquals(409,request(decision,hide,admin).statusCode());
        assertEquals("HIDDEN",jdbc.queryForObject("SELECT moderation_status FROM listings WHERE id=?",String.class,listing));
        assertTrue(request("admin/reports",null,admin).body().contains("Private evidence"));
        String mine = request("reports",null,buyer).body();
        assertTrue(mine.contains("RESOLVED"));
        assertFalse(mine.contains("Private evidence"));
        assertFalse(request("notifications",null,seller).body().contains("Misleading price"));
        assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM audit_logs WHERE resource_type='REPORT' AND resource_id=?",
                Integer.class,id));
    }

    @Test
    void profileBlocksWorkWithoutStartingAConversation() throws Exception {
        var chat = thread(buyer).get("conversation");
        String target = "users/me/blocks/" + chat.get("sellerId").asLong();
        byte[] empty = new byte[0];
        assertEquals(400, send(target, "PUT", seller, "application/json", empty).statusCode());
        assertEquals(403, send("users/me/blocks/0", "PUT", other, "application/json", empty).statusCode());
        assertEquals("false", request(target, null, other).body());
        assertEquals(204, send(target, "PUT", other, "application/json", empty).statusCode());
        assertEquals(204, send(target, "PUT", other, "application/json", empty).statusCode());
        assertEquals("true", request(target, null, other).body());
        assertEquals("false", request(target, null, buyer).body());
        assertEquals(403, request("listings/"+listing+"/conversation", Map.of(), other).statusCode());
        assertEquals("[]", request("conversations", null, other).body());
        assertEquals(204, send(target, "DELETE", other, "application/json", empty).statusCode());
        assertEquals(200, request("listings/"+listing+"/conversation", Map.of(), other).statusCode());
        // Sellers only see a conversation after the buyer sends a message or offer.
        assertEquals(204, request(path + "/messages", Map.of("key", UUID.randomUUID(), "body", "Hello"), buyer).statusCode());
        assertEquals(204, send(target, "PUT", buyer, "application/json", empty).statusCode());
        assertTrue(thread(seller).at("/conversation/blockedMe").asBoolean());
        assertEquals(204, put("/block", "DELETE", Map.of(), buyer));
        assertEquals("false", request(target, null, buyer).body());
    }

    @Test
    void blockedAccountsCanStillReportAndOnlyBlockersCanUnblock() throws Exception {
        long otherId = thread(buyer).at("/conversation/sellerId").asLong();
        assertEquals(204,put("/block","PUT",Map.of(),buyer));
        assertEquals(204,put("/block","PUT",Map.of(),buyer));
        assertEquals(1,json.readTree(request("users/me/blocks",null,buyer).body()).size());
        assertEquals("[]",request("users/me/blocks",null,seller).body());
        var input = Map.of("userId",otherId,"reason","HARASSMENT","details","Unwanted messages");
        assertEquals(400,request("reports",input,seller).statusCode());
        assertEquals(201,request("reports",input,buyer).statusCode());
        String decision = "admin/reports/"+json.readTree(request("reports",null,buyer).body()).at("/0/id").asLong()+"/decision";
        String admin = moderator();
        assertEquals(204,request(decision,Map.of("action","CLAIM","version",0),admin).statusCode());
        assertEquals(204,request(decision,Map.of("action","WARN_USER","note","Warning","version",1),admin).statusCode());
        assertTrue(request("notifications",null,seller).body().contains("Account warning"));
        assertEquals(404,send("users/me/blocks/"+otherId,"DELETE",other,"application/json",new byte[0]).statusCode());
        assertEquals(204,send("users/me/blocks/"+otherId,"DELETE",buyer,"application/json",new byte[0]).statusCode());
        assertFalse(thread(buyer).at("/conversation/blockedByMe").asBoolean());
    }

    private int offer(String user, Map<String,Object> input) throws Exception {
        return request(path+"/offers",input,user).statusCode();
    }

    @Test
    void countersAcceptanceAndExpiryKeepHistoryWithoutReservation() throws Exception {
        var propose = Map.<String,Object>of("action","PROPOSE","amount",60,"note","Can collect");
        assertEquals(403,offer(seller,propose));
        assertEquals(404,offer(other,propose));
        assertEquals(204,offer(buyer,propose));
        assertEquals(409,offer(buyer,propose));
        var initial = thread(seller);
        long id = initial.at("/offer/id").asLong();
        var accept = new HashMap<String,Object>(Map.of("action","ACCEPT","offerId",id,"version",0));
        assertEquals(403,offer(buyer,accept));
        var counter = Map.<String,Object>of("action","COUNTER","amount",65,"offerId",id,"version",0);
        assertEquals(204,offer(seller,counter));
        assertEquals(409,offer(buyer,accept));
        accept.put("version",1);
        assertEquals(204,offer(buyer,accept));
        var result = thread(seller);
        assertEquals("ACCEPTED",result.at("/offer/status").asString());
        assertEquals(65,result.at("/offer/amount").asInt());
        assertEquals(3,result.get("events").size());
        assertEquals(3,result.at("/events/2/sequence").asInt());
        assertEquals(86400,jdbc.queryForObject("SELECT TIMESTAMPDIFF(SECOND,accepted_at,expires_at) FROM offers WHERE id=?",Integer.class,id));
        assertEquals("ACTIVE",jdbc.queryForObject("SELECT listing_status FROM listings WHERE id=?",String.class,listing));
        jdbc.update("UPDATE offers SET expires_at=UTC_TIMESTAMP()-INTERVAL 1 SECOND WHERE id=?",id);
        assertTrue(thread(buyer).get("offer").isNull());
        assertEquals("EXPIRED",thread(buyer).at("/events/3/type").asString());
        assertEquals(204,offer(buyer,propose));
        long next = thread(buyer).at("/offer/id").asLong();
        assertEquals(204,offer(buyer,Map.of("action","WITHDRAW","offerId",next,"version",0)));
        assertEquals(204,offer(buyer,propose));
        long last = thread(seller).at("/offer/id").asLong();
        assertEquals(204,offer(seller,Map.of("action","REJECT","offerId",last,"version",0)));
        jdbc.update("UPDATE listings SET listing_status='INACTIVE' WHERE id=?",listing);
        assertEquals(409,offer(buyer,propose));
    }

    @Test
    void competingResponsesOnlyChangeTheOfferOnce() throws Exception {
        assertEquals(204, offer(buyer, Map.of("action", "PROPOSE", "amount", 60)));
        long id = thread(seller).at("/offer/id").asLong();
        try (var executor = Executors.newFixedThreadPool(2)) {
            var accept = executor.submit(() -> offer(seller, Map.of("action", "ACCEPT", "offerId", id, "version", 0)));
            var reject = executor.submit(() -> offer(seller, Map.of("action", "REJECT", "offerId", id, "version", 0)));
            assertEquals(List.of(204, 409), java.util.stream.Stream.of(accept.get(), reject.get()).sorted().toList());
        }
        assertEquals(2, thread(buyer).get("events").size());
    }

    @Test
    void concurrentRetriesSaveOneMessage() throws Exception {
        var body = Map.of("key", UUID.randomUUID(), "body", "Available?");
        try (var executor = Executors.newFixedThreadPool(2)) {
            Callable<Integer> send = () -> request(path + "/messages", body, buyer).statusCode();
            var first = executor.submit(send);
            var retry = executor.submit(send);
            assertEquals(204, first.get());
            assertEquals(204, retry.get());
        }
        assertEquals(1, thread(seller).get("events").size());
    }

    private class Socket implements WebSocket.Listener, AutoCloseable {
        final BlockingQueue<String> frames = new LinkedBlockingQueue<>();
        final WebSocket webSocket;
        Socket(String token) throws Exception {
            webSocket = client.newWebSocketBuilder().subprotocols("v12.stomp")
                    .buildAsync(URI.create("ws://127.0.0.1:"+port+"/api/ws"),this).get(5,TimeUnit.SECONDS);
            write("CONNECT\naccept-version:1.2\nhost:localhost\nAuthorization:Bearer "+token+"\n\n");
        }
        void write(String data) { webSocket.sendText(data+"\0",true).join(); }
        String next() throws Exception { return Objects.toString(frames.poll(5,TimeUnit.SECONDS),"timeout"); }
        public CompletionStage<?> onText(WebSocket ws, CharSequence text, boolean last) {
            frames.add(text.toString()); ws.request(1); return null;
        }
        public void close() { webSocket.abort(); }
    }

    @Test
    void privateWebSocketAcceptsOnlyTheAuthenticatedUserQueue() throws Exception {
        try (var invalid = new Socket("invalid")) {
            assertTrue(invalid.next().startsWith("ERROR"));
        }
        try (var bad = new Socket(other)) {
            assertTrue(bad.next().startsWith("CONNECTED"));
            bad.write("SUBSCRIBE\nid:1\ndestination:/queue/inbox\n\n");
            assertTrue(bad.next().startsWith("ERROR"));
        }
        try (var recipient = new Socket(seller); var outsider = new Socket(other)) {
            for (Socket socket : List.of(recipient,outsider)) {
                assertTrue(socket.next().startsWith("CONNECTED"));
                socket.write("SUBSCRIBE\nid:1\ndestination:/user/queue/inbox\n\n");
            }
            assertEquals(204,request(path+"/messages",Map.of("key",UUID.randomUUID(),"body","Private text"),buyer).statusCode());
            var message = recipient.next();
            assertTrue(message.startsWith("MESSAGE") && message.contains("Private text"),message);
            assertNull(outsider.frames.poll(300,TimeUnit.MILLISECONDS));
        }
    }
}
