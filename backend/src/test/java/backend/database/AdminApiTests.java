package backend.database;

import org.junit.jupiter.api.*;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;

import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class AdminApiTests extends ApiTestSupport {
    private static final IsolatedDatabase DATABASE = IsolatedDatabase.create(DatabaseSettings.load());
    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry properties) { configure(properties,DATABASE); }
    @AfterAll
    static void cleanup() { DATABASE.close(); }

    private String admin;
    private long administrator;

    private long id(String email) {
        return jdbc.queryForObject("SELECT id FROM users WHERE email=?", Long.class, email);
    }

    @BeforeEach
    void setup() throws Exception {
        String email = UUID.randomUUID()+"@example.org";
        admin = adminLogin(email);
        administrator = id(email);
    }

    @Test
    void guestCustomerAndAdminHaveDistinctAccessToAccountAndMarketplacePages() throws Exception {
        String customer = login(UUID.randomUUID() + "@example.org").get("accessToken").asString();
        for (String path : new String[]{"categories", "listings"}) {
            assertReadAccess(path, customer, 200, 200, 200);
        }
        for (String path : new String[]{"users/me", "users/me/login-methods"}) {
            assertReadAccess(path, customer, 401, 200, 200);
        }
        for (String path : new String[]{"users/me/addresses", "users/me/listings", "users/me/blocks",
                "cart", "orders", "orders/sales", "conversations", "notifications",
                "notifications/unread", "reports"}) {
            assertReadAccess(path, customer, 401, 200, 403);
        }
        for (String path : new String[]{"admin/overview", "admin/categories", "admin/reports",
                "admin/records/users", "admin/records/listings", "admin/records/orders",
                "admin/records/payments", "admin/records/activity"}) {
            assertReadAccess(path, customer, 401, 403, 200);
        }
    }

    private void assertReadAccess(String path, String customer, int guestStatus, int customerStatus,
                                  int adminStatus) throws Exception {
        assertEquals(guestStatus, request(path, null, null).statusCode(), "Guest GET " + path);
        assertEquals(customerStatus, request(path, null, customer).statusCode(), "Customer GET " + path);
        assertEquals(adminStatus, request(path, null, admin).statusCode(), "Admin GET " + path);
    }

    @Test
    void dedicatedAccountsAndCookiesCannotCrossSites() throws Exception {
        String email = UUID.randomUUID() + "@example.org";
        createAdmin(email);
        post("login", credentials(email), 401);
        String buyer = UUID.randomUUID() + "@example.org";
        var customer = login(buyer);
        var login = webSessionRequest("login", credentials(buyer), null);
        assertEquals(200, login.statusCode());
        assertTrue(login.headers().firstValue("Set-Cookie").orElseThrow().startsWith("loopify_refresh="));
        assertTrue(json.readTree(login.body()).has("accessToken"));
        assertEquals(200, request("users/me", null, admin).statusCode());
        assertEquals(403, request("users/me/listings", null, admin).statusCode());
        var response = webSessionRequest("login", credentials(email), null);
        String header = response.headers().firstValue("Set-Cookie").orElseThrow();
        assertTrue(header.contains("Path=/api/auth/web"));
        assertTrue(header.startsWith("loopify_refresh=admin."));
        String cookie = header.split(";")[0];
        String secret = cookie.substring("loopify_refresh=admin.".length());
        post("refresh", Map.of("refreshToken", secret), 401);
        assertEquals(401, webSessionRequest("refresh", null, "loopify_refresh=" + secret).statusCode());
        assertEquals(401, webSessionRequest("refresh", null,
                "loopify_refresh=admin." + customer.get("refreshToken").asString()).statusCode());
        var rotated = webSessionRequest("refresh", null, cookie);
        assertEquals(200, rotated.statusCode());
        assertEquals(200, request("admin/overview", null,
                json.readTree(rotated.body()).get("accessToken").asString()).statusCode());
        var next = rotated.headers().firstValue("Set-Cookie").orElseThrow().split(";")[0];
        assertEquals(204, webSessionRequest("logout", null, next).statusCode());
        assertEquals(401, webSessionRequest("refresh", null, next).statusCode());
    }

    private JsonNode get(String path) throws Exception {
        var result = request("admin/"+path,null,admin);
        assertEquals(200,result.statusCode(),result.body());
        return json.readTree(result.body());
    }

    private Map<String,Object> change(String action, int version) {
        return Map.of("action",action,"reason","CORRECTION","version",version);
    }

    @Test
    void privateDashboardAndSessionRevocation() throws Exception {
        String email="customer@example.org";
        var credentials = login(email);
        String old = credentials.get("accessToken").asString();
        long customer=id(email);
        String path="admin/users/"+customer;
        for (String section : new String[]{"users","listings","orders","payments","activity"}) {
            String list="records/"+section;
            assertEquals(401,request("admin/"+list,null,null).statusCode());
            assertEquals(403,request("admin/"+list,null,old).statusCode());
            assertFalse(get(list).toString().contains(email));
        }
        assertEquals(403,request("admin/overview",null,old).statusCode());
        assertEquals(7,get("overview").get("days").size());
        assertEquals(30,get("overview?days=30").get("days").size());
        assertEquals(400,request("admin/overview?days=999",null,admin).statusCode());
        assertEquals(403,request(path,change("SUSPEND",0),old).statusCode());
        assertEquals(403,request("admin/users/"+administrator,change("SUSPEND",0),admin).statusCode());
        assertEquals(204,request(path,change("SUSPEND",0),admin).statusCode());
        assertEquals(401,request("users/me",null,old).statusCode());
        post("login",credentials(email),401);
        assertEquals(409,request(path,change("REACTIVATE",0),admin).statusCode());
        assertEquals(customer,get("records/users?status=SUSPENDED").at("/items/0/id").asLong());
        assertEquals(204,request(path,change("REACTIVATE",1),admin).statusCode());
        assertEquals(401,request("users/me",null,old).statusCode());
        post("refresh",Map.of("refreshToken",credentials.get("refreshToken").asString()),401);
        post("login",credentials(email),200);
        var log = get("records/activity?status=USER");
        assertEquals(2,log.get("items").size());
        assertEquals("REACTIVATE",log.at("/items/0/action").asString());
    }

    @Test
    void listingModerationAndPaging() throws Exception {
        login("seller@example.org");
        long owner = id("seller@example.org");
        for(int i=0;i<21;i++)
            jdbc.update("""
                    INSERT INTO listings(seller_id,category_id,title,description,price,item_condition,city,state_region,courier_fee,listing_status)
                    SELECT ?,id,?,'Oak',75,'GOOD','Ipoh','Perak',0,'ACTIVE' FROM categories WHERE slug='books'
                    """,owner,"Desk "+i);
        var page = get("records/listings?q=Desk");
        assertTrue(page.get("more").asBoolean());
        assertEquals(20,page.get("items").size());
        assertEquals(1,get("records/listings?page=1").get("items").size());
        long listing = page.at("/items/0/id").asLong();
        String path="admin/listings/"+listing;
        assertEquals(204,request(path,change("HIDE",0),admin).statusCode());
        assertEquals(409,request(path,change("HIDE",0),admin).statusCode());
        assertEquals(20,get("overview").get("activeListings").asInt());
        assertEquals(1,get("records/listings?status=HIDDEN").get("items").size());
        assertEquals(204,request(path,change("RESTORE",1),admin).statusCode());
        assertEquals(21,get("overview").get("activeListings").asInt());
        assertEquals(2,get("records/activity?status=LISTING").get("items").size());
    }
}
