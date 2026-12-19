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
        admin = login(email).get("accessToken").asString();
        administrator = id(email);
        jdbc.update("INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code='ADMIN'", administrator);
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
