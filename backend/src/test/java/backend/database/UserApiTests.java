package backend.database;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.ByteArrayOutputStream;
import java.net.http.HttpResponse;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class UserApiTests extends ApiTestSupport {
    private static final IsolatedDatabase DATABASE = IsolatedDatabase.create(DatabaseSettings.load());
    @TempDir static Path directory;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry properties) {
        configure(properties, DATABASE);
        properties.add("app.media.directory", () -> directory.toString());
    }

    @AfterAll
    static void cleanup() { DATABASE.close(); }

    @Test
    void passwordChangeAndDeletionRequireIdentityAndInvalidateSessions() throws Exception {
        String email = "close@example.org";
        var token = login(email).get("accessToken").asString();
        var second = post("login", credentials(email), 200).get("accessToken").asString();
        String password = "replacement passphrase";
        assertEquals(400, request("users/me/password", Map.of("currentPassword","incorrect","password",password), token).statusCode());
        assertEquals(204, request("users/me/password", Map.of("currentPassword","example passphrase","password",password), token).statusCode());
        assertEquals(401, request("users/me", null, second).statusCode());
        post("login", credentials(email), 401);
        token = post("login", Map.of("email",email,"password",password), 200).get("accessToken").asString();
        assertEquals(400, request("users/me/delete", Map.of("confirmation","DELETE","password","incorrect"), token).statusCode());
        assertEquals(400, request("users/me/delete", Map.of("confirmation","no","password",password), token).statusCode());
        assertEquals(204, request("users/me/delete", Map.of("confirmation","DELETE","password",password), token).statusCode());
        assertEquals(401, request("users/me", null, token).statusCode());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE email=?", Integer.class,email));
        post("login", Map.of("email",email,"password",password),401);
    }

    private HttpResponse<String> profile(String token, Map<String,Object> input, boolean photo) throws Exception {
        var bytes = new ByteArrayOutputStream();
        bytes.write("--form\r\nContent-Disposition: form-data; name=\"profile\"\r\nContent-Type: application/json\r\n\r\n".getBytes());
        bytes.write(json.writeValueAsBytes(input));
        if (photo) {
            bytes.write(("\r\n--form\r\nContent-Disposition: form-data; name=\"avatar\"; filename=\"test.png\""
                    + "\r\nContent-Type: image/png\r\n\r\n").getBytes());
            javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(12,12,1),"png",bytes);
        }
        bytes.write("\r\n--form--\r\n".getBytes());
        return send("users/me", "PUT", token, "multipart/form-data; boundary=form", bytes.toByteArray());
    }

    @Test
    void updatesOnlyProfileFieldsAndRemovesAvatar() throws Exception {
        var token = login("profile@example.org").get("accessToken").asString();
        var input = new HashMap<String,Object>();
        input.put("displayName", " Lee ");
        input.put("email", "changed@example.org");
        input.put("roles", java.util.List.of("ADMIN"));
        input.put("bio", " Collector ");
        input.put("version", 0);
        input.put("phone", "invalid");
        assertEquals(400, profile(token,input,false).statusCode());
        input.put("phone", "+60 12 345 6789");
        var result = profile(token,input,true);
        assertEquals(200, result.statusCode(), result.body());
        var data = json.readTree(request("users/me",null,token).body());
        assertEquals("profile@example.org",data.get("email").asString());
        assertEquals("Lee", data.get("displayName").asString());
        assertEquals("Collector",data.get("bio").asString());
        assertEquals("[\"USER\"]", data.get("roles").toString());
        assertEquals(1,data.get("version").asInt());
        String path = "avatars/" + data.get("avatar").asString();
        assertEquals(200,request(path,null,null).statusCode());
        assertEquals(409,profile(token,input,false).statusCode());
        input.put("version",1);
        input.put("removeAvatar",true);
        assertEquals(200,profile(token,input,false).statusCode());
        assertEquals(404,request(path,null,null).statusCode());
    }

    @Test
    void addressesStayPrivateAndRejectStaleWrites() throws Exception {
        String path = "users/me/addresses";
        var owner = login("home@example.org").get("accessToken").asString();
        var other = login("away@example.org").get("accessToken").asString();
        assertEquals(401,request(path,null,null).statusCode());
        var input = new HashMap<String,Object>(Map.of("label","Home","recipientName","Alex","phone","0123456789",
                "line1","1 Jalan Test","city","Kangar","stateRegion","Perlis","postalCode","123","countryCode","my"));
        assertEquals(400,request(path,input,owner).statusCode());
        input.put("postalCode","01000");
        var created = request(path,input,owner);
        assertEquals(201,created.statusCode(),created.body());
        var row = json.readTree(created.body());
        assertEquals("01000",row.get("postalCode").asString());
        assertEquals("MY",row.get("countryCode").asString());
        assertTrue(json.readTree(request(path,null,other).body()).isEmpty());
        String url = path + "/" + row.get("id").asLong();
        String stamp = row.get("updatedAt").asString();
        input.put("updatedAt",stamp);
        input.put("label","Work");
        var body = json.writeValueAsBytes(input);
        assertEquals(404,send(url,"PUT",other,"application/json",body).statusCode());
        assertEquals(404,send(url+"?updatedAt="+stamp,"DELETE",other,"application/json",new byte[0]).statusCode());
        var updated = send(url,"PUT",owner,"application/json",body);
        assertEquals(200,updated.statusCode(),updated.body());
        assertEquals(409,send(url,"PUT",owner,"application/json",body).statusCode());
        assertEquals(409,send(url+"?updatedAt="+stamp,"DELETE",owner,"application/json",new byte[0]).statusCode());
        var next = json.readTree(updated.body());
        assertEquals("Work", next.get("label").asString());
        assertEquals(204,send(url+"?updatedAt="+next.get("updatedAt").asString(),"DELETE",owner,
                "application/json",new byte[0]).statusCode());
        assertTrue(json.readTree(request(path,null,owner).body()).isEmpty());
    }
}
