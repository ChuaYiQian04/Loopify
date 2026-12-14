package backend.database;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;

import java.net.URI;
import java.net.http.*;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;

class AuthApiTests extends ApiTestSupport {
    private static final IsolatedDatabase DATABASE = IsolatedDatabase.create(DatabaseSettings.load());

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry properties) {
        configure(properties, DATABASE);
    }

    @AfterAll
    static void cleanup() { DATABASE.close(); }

    @Test
    void browserSessionRotatesAndRevokesWithoutExposingRefreshToken() throws Exception {
        register("browser@example.org");
        String base = "http://127.0.0.1:" + port + "/api/auth/web/";
        var builder = HttpRequest.newBuilder().timeout(Duration.ofSeconds(15))
                .header("Content-Type", "application/json").header("Origin", "http://localhost:5173")
                .header("X-Loopify-Web", "1");
        var login = client.send(builder.uri(URI.create(base + "login")).POST(HttpRequest.BodyPublishers.ofString(
                json.writeValueAsString(credentials("browser@example.org")))).build(), HttpResponse.BodyHandlers.ofString());
        assertEquals(200, login.statusCode());
        assertEquals("http://localhost:5173", login.headers().firstValue("Access-Control-Allow-Origin").orElseThrow());
        assertFalse(json.readTree(login.body()).has("refreshToken"));
        String cookie = login.headers().firstValue("Set-Cookie").orElseThrow();
        assertTrue(cookie.contains("HttpOnly") && cookie.contains("SameSite=Strict"));
        builder.uri(URI.create(base + "refresh")).POST(HttpRequest.BodyPublishers.noBody())
                .setHeader("Cookie", cookie.split(";")[0]);
        var blocked = client.send(builder.copy().setHeader("Origin", "https://example.org").build(),
                HttpResponse.BodyHandlers.ofString());
        assertEquals(403, blocked.statusCode());
        var refreshed = client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
        assertEquals(200, refreshed.statusCode());
        var access = json.readTree(refreshed.body());
        assertEquals(200, me(access));
        var next = refreshed.headers().firstValue("Set-Cookie").orElseThrow();
        assertNotEquals(cookie, next);
        var logout = client.send(builder.uri(URI.create(base + "logout")).setHeader("Cookie", next.split(";")[0])
                .build(), HttpResponse.BodyHandlers.ofString());
        assertEquals(204, logout.statusCode());
        assertTrue(logout.headers().firstValue("Set-Cookie").orElseThrow().contains("Max-Age=0"));
        assertEquals(401, me(access));
    }

    private Map<String,String> refresh(JsonNode pair) {
        return Map.of("refreshToken", pair.get("refreshToken").asString());
    }

    private int me(JsonNode pair) throws Exception {
        return request("users/me", null, pair.get("accessToken").asString()).statusCode();
    }

    @Test
    void validationReturnsFieldErrorsWithoutEchoingInput() throws Exception {
        var result = post("register", Map.of("email", "invalid", "password", "short", "displayName", " "), 400);
        assertEquals(400, result.get("status").asInt());
        assertEquals("VALIDATION_FAILED", result.get("code").asString());
        assertFalse(result.get("message").asString().isBlank());
        for (String field : List.of("email", "password", "displayName")) {
            assertFalse(result.get("errors").get(field).asString().isBlank());
        }
        assertFalse(result.toString().contains("short"));
        var tooLong = post("login", Map.of("email", "alex@example.org", "password", "\u00e9".repeat(37)), 400);
        assertTrue(tooLong.get("errors").has("password"));
    }

    @Test
    void securityErrorsMatchControllerErrors() throws Exception {
        var denied = post("login", credentials("missing@example.org"), 401);
        assertEquals("UNAUTHORIZED", denied.get("code").asString());
        assertEquals(401, denied.get("status").asInt());
        assertEquals(denied, json.readTree(request("users/me", null, null).body()));
        assertEquals(denied, json.readTree(request("users/me", null, "invalid").body()));
        var pair = login("denied@example.org");
        var response = request("admin/check", null, pair.get("accessToken").asString());
        assertEquals(403, response.statusCode());
        var forbidden = json.readTree(response.body());
        assertEquals("FORBIDDEN", forbidden.get("code").asString());
        assertEquals(403, forbidden.get("status").asInt());
        assertTrue(forbidden.get("errors").isObject());
    }

    @Test
    void configuredDurationsApplyAndRotationPreservesDeadline() throws Exception {
        var pair = login("duration@example.org");
        assertEquals(300, pair.get("expiresIn").asInt());
        var rotated = post("refresh", refresh(pair), 200);
        assertEquals(300, rotated.get("expiresIn").asInt());
        var deadlines = jdbc.queryForList("select expires_at from refresh_tokens t join users u on u.id=t.user_id "
                + "where u.email='duration@example.org'", java.time.LocalDateTime.class);
        assertEquals(2, deadlines.size());
        assertEquals(deadlines.getFirst(), deadlines.getLast());
        var expected = jdbc.queryForObject("select utc_timestamp(6) + interval 2 day", java.time.LocalDateTime.class);
        long offset = Duration.between(expected, deadlines.getFirst()).toSeconds();
        assertTrue(Math.abs(offset) < 30, "Refresh deadline offset in seconds: " + offset);
    }

    @Test
    void registrationAssignsUserAndProtectsCredentials() throws Exception {
        var profile = register("Alex@example.org");
        assertEquals("alex@example.org", profile.get("email").asString());
        assertEquals("Alex", profile.get("displayName").asString());
        assertEquals("[\"USER\"]", profile.get("roles").toString());
        assertFalse(profile.toString().contains("password"));
        assertTrue(jdbc.queryForObject("select password_hash from users where email='alex@example.org'",
                String.class).startsWith("{bcrypt}"));
        post("register", Map.of("email","alex@example.org","displayName","Alex","password","example passphrase"),409);
    }

    @Test
    void validationAndUnauthorizedResponses() throws Exception {
        for (String password : List.of("short", "x".repeat(73), "\u00e9".repeat(37))) {
            post("register", Map.of("email","valid@example.org","displayName","Alex","password",password),400);
        }
        post("register", Map.of("email","invalid","displayName"," ","password","example passphrase"),400);
        post("login", credentials("unknown@example.org"),401);
        assertEquals(401, request("users/me", null, null).statusCode());
        assertEquals(401, request("users/me", null, "invalid").statusCode());
    }

    @Test
    void rotatesDetectsReplayAndLogsOutOnlyOneSession() throws Exception {
        var first = login("rotate@example.org");
        assertEquals(200, me(first));
        String access = first.get("accessToken").asString();
        assertEquals(403, request("admin/check", null, access).statusCode());
        assertEquals(401, request("users/me", null, access + "x").statusCode());
        post("login", Map.of("email","rotate@example.org","password","wrong"),401);
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(
                first.get("refreshToken").asString().getBytes(java.nio.charset.StandardCharsets.US_ASCII));
        assertEquals(1, jdbc.queryForObject("select count(*) from refresh_tokens where token_hash=?",Integer.class,digest));
        var other = post("login", credentials("rotate@example.org"), 200);
        var second = post("refresh", refresh(first), 200);
        assertNotEquals(refresh(first), refresh(second));
        assertEquals(200, me(second));
        post("refresh", refresh(first), 401);
        assertEquals(401, me(second));
        post("refresh", refresh(second), 401);
        assertEquals(200, me(other));
        post("logout", refresh(other), 204);
        post("logout", refresh(other), 204);
        assertEquals(401, me(other));
        post("refresh", refresh(other), 401);
    }

    @Test
    void inactiveAccountsAndExpiredSessionsAreDenied() throws Exception {
        for (var status : List.of("SUSPENDED","DEACTIVATED")) {
            String email = status + "@example.org";
            var pair = login(email);
            jdbc.update("update users set account_status=? where email=?", status,email);
            assertEquals(401, me(pair));
            post("login", credentials(email),401);
            post("refresh", refresh(pair),401);
        }
        var expired = login("expired@example.org");
        jdbc.update("update refresh_tokens set created_at=utc_timestamp()-interval 2 day, "
                + "expires_at=utc_timestamp()-interval 1 hour where user_id=(select id from users where email=?)",
                "expired@example.org");
        assertEquals(401, me(expired));
        post("refresh", refresh(expired),401);
    }

    @Test
    void simultaneousRefreshAllowsOnlyOneRotation() throws Exception {
        var input = refresh(login("race@example.org"));
        var start = new CyclicBarrier(2);
        Callable<Integer> task = () -> {
            start.await(10, TimeUnit.SECONDS);
            return request("auth/refresh", input, null).statusCode();
        };
        try (var pool = Executors.newFixedThreadPool(2)) {
            var a = pool.submit(task);
            var b = pool.submit(task);
            assertEquals(List.of(200,401), java.util.stream.Stream.of(a.get(), b.get()).sorted().toList());
        }
    }
}
