package backend.database;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

@DirtiesContext
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"server.address=127.0.0.1", "app.auth.access-token-expiration=5m",
                "app.auth.refresh-token-expiration=2d"})
abstract class ApiTestSupport {
    @Autowired backend.auth.service.AuthService auth;

    void createAdmin(String email) {
        auth.createAdmin(new backend.auth.dto.request.RegisterRequest(email, credentials(email).get("password"), "Moderator"));
    }

    HttpResponse<String> webSessionRequest(String action, Object body, String cookie) throws Exception {
        String path = "/api/auth/web/" + action;
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .header("X-Loopify-Web", "1").header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
        if (cookie != null) builder.header("Cookie", cookie);
        return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    String adminLogin(String email) throws Exception {
        createAdmin(email);
        var response = webSessionRequest("login", credentials(email), null);
        assertEquals(200, response.statusCode(), response.body());
        return json.readTree(response.body()).get("accessToken").asString();
    }

    final HttpClient client = HttpClient.newHttpClient();
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;

    static void configure(DynamicPropertyRegistry properties, IsolatedDatabase database) {
        properties.add("spring.datasource.url", () -> database.settings().url());
        properties.add("spring.datasource.username", () -> database.settings().username());
        properties.add("spring.datasource.password", () -> database.settings().password());
    }

    HttpResponse<String> request(String path, Object body, String bearer) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/" + path))
                .timeout(Duration.ofSeconds(20));
        if (body != null) builder.header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
        if (bearer != null) builder.header("Authorization", "Bearer " + bearer);
        return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    HttpResponse<String> send(String path, String method, String token, String type, byte[] body) throws Exception {
        return client.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/" + path))
                .header("Authorization", "Bearer " + token).header("Content-Type", type)
                .method(method, HttpRequest.BodyPublishers.ofByteArray(body)).build(), HttpResponse.BodyHandlers.ofString());
    }

    JsonNode post(String action, Object body, int expected) throws Exception {
        var response = request("auth/" + action, body, null);
        assertEquals(expected, response.statusCode(), action);
        return json.readTree(response.body().isEmpty() ? "{}" : response.body());
    }

    Map<String,String> credentials(String email) {
        return Map.of("email", email, "password", "example passphrase");
    }

    JsonNode register(String email) throws Exception {
        var data = new HashMap<>(credentials(email));
        data.put("displayName", " Alex ");
        data.put("role", "ADMIN");
        return post("register", data, 201);
    }

    JsonNode login(String email) throws Exception {
        register(email);
        return post("login", credentials(email), 200);
    }
}
