package backend.database;

import backend.auth.service.GoogleIdentity;
import backend.common.exception.UnauthorizedException;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import jakarta.mail.Multipart;
import jakarta.mail.Session;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.*;
import java.util.Map;
import java.util.Properties;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class RecoveryApiTests extends ApiTestSupport {
    private static final IsolatedDatabase DATABASE = IsolatedDatabase.create(DatabaseSettings.load());
    @MockitoBean JavaMailSender mail;
    @MockitoBean GoogleIdentity google;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry properties) {
        configure(properties, DATABASE);
        properties.add("SMTP_USERNAME", () -> "support@example.org");
        properties.add("SMTP_PASSWORD", () -> "test-only");
        properties.add("app.recovery.web-origin", () -> "https://test.example.org");
    }

    @AfterAll
    static void cleanup() { DATABASE.close(); }

    @Test
    void linkIsPrivateSingleUseAndRevokesExistingSessions() throws Exception {
        String email = "recovery@example.org";
        Session session = Session.getInstance(new Properties());
        when(mail.createMimeMessage()).thenAnswer(invocation -> new MimeMessage(session));
        var pair = login(email);
        var known = request("auth/forgot-password", Map.of("email", email), null);
        var unknown = request("auth/forgot-password", Map.of("email", "missing@example.org"), null);
        assertEquals(202, known.statusCode());
        assertEquals(known.statusCode(), unknown.statusCode());
        assertEquals("", known.body());
        assertEquals(known.body(), unknown.body());
        var message = ArgumentCaptor.forClass(MimeMessage.class);
        verify(mail, timeout(5000)).send(message.capture());
        // Serialize the complete email to catch encoding and inline resource issues.
        var bytes = new ByteArrayOutputStream();
        message.getValue().writeTo(bytes);
        var delivered = new MimeMessage(session, new ByteArrayInputStream(bytes.toByteArray()));
        var sender = (InternetAddress) delivered.getFrom()[0];
        assertEquals("support@example.org", sender.getAddress());
        assertEquals("Loopify", sender.getPersonal());
        assertEquals("Reset your Loopify password", delivered.getSubject());
        assertArrayEquals(new InternetAddress[]{new InternetAddress(email)}, delivered.getAllRecipients());
        assertTrue(delivered.isMimeType("multipart/related"));
        var body = (Multipart) delivered.getContent();
        assertTrue(body.getBodyPart(0).isMimeType("multipart/alternative"));
        var formats = (Multipart) body.getBodyPart(0).getContent();
        assertTrue(formats.getBodyPart(0).isMimeType("text/plain"));
        assertTrue(formats.getBodyPart(1).isMimeType("text/html"));
        String text = (String) formats.getBodyPart(0).getContent();
        String html = (String) formats.getBodyPart(1).getContent();
        assertTrue(text.contains("15 minutes") && html.contains("15 minutes"));
        assertTrue(html.contains("cid:loopify-logo"));
        var logo = body.getBodyPart(1);
        assertTrue(logo.isMimeType("image/png"));
        assertEquals("<loopify-logo>", logo.getHeader("Content-ID")[0]);
        assertTrue(logo.getSize() > 0);
        assertTrue(text.contains("https://test.example.org/reset-password#token="));
        String token = text.split("#token=")[1].substring(0,43);
        String link = "https://test.example.org/reset-password#token=" + token;
        assertEquals(2, html.split(java.util.regex.Pattern.quote("href=\"" + link + "\"")).length - 1);
        assertTrue(html.contains(">" + link + "</a>"));
        assertFalse(html.contains("{{resetUrl}}"));
        post("forgot-password", Map.of("email",email), 202);
        verify(mail, after(300).times(1)).send(any(MimeMessage.class));
        var reset = Map.of("token",token,"password","my new example password");
        post("reset-password", Map.of("token",token,"password","short"), 400);
        post("reset-password", reset, 204);
        post("reset-password", reset, 400);
        assertEquals(401,request("users/me",null,pair.get("accessToken").asString()).statusCode());
        post("refresh",Map.of("refreshToken",pair.get("refreshToken").asString()),401);
        post("login", credentials(email), 401);
        post("login", Map.of("email",email,"password",reset.get("password")),200);
    }

    @Test
    void expiredLinkIsRejected() throws Exception {
        var id = register("expired@example.org").get("id").asLong();
        String value = "a".repeat(43);
        jdbc.update("""
                INSERT INTO password_resets VALUES (?,UNHEX(SHA2(?,256)),UTC_TIMESTAMP()-INTERVAL 16 MINUTE,
                UTC_TIMESTAMP()-INTERVAL 1 MINUTE)
                """,id,value);
        post("reset-password",Map.of("token",value,"password","new example password"),400);
        post("login",credentials("expired@example.org"),200);
    }

    @Test
    void googleAdministratorUsesWebOnlyAndCanAddAndRecoverPassword() throws Exception {
        String email = "google-admin@gmail.com";
        var identity = new GoogleIdentity.Identity("admin-sub", email, "Admin");
        when(google.verify("test")).thenReturn(identity);
        when(google.verifyMobile("native")).thenReturn(identity);
        assertEquals(200, signIn().statusCode());
        jdbc.update("UPDATE user_roles SET role_id=(SELECT id FROM roles WHERE code='ADMIN') " +
                "WHERE user_id=(SELECT id FROM users WHERE email=?)", email);
        var login = signIn();
        assertEquals(200, login.statusCode());
        assertTrue(login.headers().firstValue("Set-Cookie").orElseThrow().startsWith("loopify_refresh=admin."));
        String access = json.readTree(login.body()).get("accessToken").asString();
        assertEquals(200, request("admin/overview", null, access).statusCode());
        post("google", Map.of("credential","native"), 401);
        assertEquals(401, webSessionRequest("login", credentials(email), null).statusCode());
        var methods = json.readTree(request("users/me/login-methods", null, access).body());
        assertFalse(methods.get("hasPassword").asBoolean());
        assertTrue(methods.get("googleLinked").asBoolean());
        String password = credentials(email).get("password");
        assertEquals(400, request("users/me/login-methods/disconnect", Map.of("currentPassword",password),access).statusCode());
        when(google.verify("other")).thenReturn(new GoogleIdentity.Identity("another-sub",email,"Other"));
        assertEquals(400,request("users/me/login-methods/set-password",
                Map.of("credential","other","password",password),access).statusCode());
        assertEquals(204,request("users/me/login-methods/set-password",
                Map.of("credential","test","password",password),access).statusCode());
        assertEquals(401,request("admin/overview",null,access).statusCode());
        var next = webSessionRequest("login", credentials(email), null);
        assertEquals(200, next.statusCode());
        assertEquals(200, signIn().statusCode());
        String bearer = json.readTree(next.body()).get("accessToken").asString();
        assertEquals(400,request("users/me/login-methods/set-password",
                Map.of("credential","test","password",password),bearer).statusCode());
        assertEquals(204,request("users/me/password",
                Map.of("currentPassword",password,"password","another long password"),bearer).statusCode());
        when(mail.createMimeMessage()).thenAnswer(invocation -> new MimeMessage(Session.getInstance(new Properties())));
        post("forgot-password",Map.of("email",email),202);
        var message = ArgumentCaptor.forClass(MimeMessage.class);
        verify(mail,timeout(5000)).send(message.capture());
        String value = jdbc.queryForObject("SELECT google_subject FROM users WHERE email=?",String.class,email);
        assertEquals("admin-sub",value);
        var body = (Multipart) message.getValue().getContent();
        String text = (String) ((Multipart) body.getBodyPart(0).getContent()).getBodyPart(0).getContent();
        post("reset-password",Map.of("token",text.split("#token=")[1].substring(0,43),"password",password),204);
        assertEquals(200, webSessionRequest("login",credentials(email),null).statusCode());
        assertEquals(200, signIn().statusCode());
    }

    @Test
    void linkingRequiresBothProofsAndDisconnectKeepsPassword() throws Exception {
        String email = "linked@gmail.com";
        String password = credentials(email).get("password");
        String token = login(email).get("accessToken").asString();
        when(google.verify("test")).thenReturn(new GoogleIdentity.Identity("link-sub",email,"Member"));
        when(google.verify("wrong")).thenReturn(new GoogleIdentity.Identity("wrong-sub","other@gmail.com","Other"));
        String path = "users/me/login-methods/";
        assertEquals(409,signIn().statusCode());
        assertEquals(400,request(path+"connect",Map.of("currentPassword","wrong","credential","test"),token).statusCode());
        assertEquals(400,request(path+"connect",Map.of("currentPassword",password,"credential","wrong"),token).statusCode());
        assertEquals(204,request(path+"connect",Map.of("currentPassword",password,"credential","test"),token).statusCode());
        assertEquals(401,request("users/me",null,token).statusCode());
        assertEquals(200,signIn().statusCode());
        String next = post("login",credentials(email),200).get("accessToken").asString();
        assertEquals(400,request(path+"disconnect",Map.of("currentPassword","wrong"),next).statusCode());
        assertEquals(204,request(path+"disconnect",Map.of("currentPassword",password),next).statusCode());
        assertEquals(409,signIn().statusCode());
        post("login",credentials(email),200);
    }

    private HttpResponse<String> signIn() throws Exception {
        return client.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+"/api/auth/web/google"))
                .header("X-Loopify-Web","1").header("Content-Type","application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(Map.of("credential","test"))))
                .build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void mobileGoogleReturnsRotatingTokensForTheSameAccount() throws Exception {
        when(google.mobileClients()).thenReturn(new GoogleIdentity.MobileClients("web-client",true,""));
        var providers = request("auth/providers", null, null);
        assertEquals(200, providers.statusCode());
        assertTrue(json.readTree(providers.body()).get("androidEnabled").asBoolean());
        var identity = new GoogleIdentity.Identity("native-sub","phone@gmail.com","Alex");
        when(google.verifyMobile("native")).thenReturn(identity);
        when(google.verify("test")).thenReturn(identity);
        assertEquals(200, signIn().statusCode());
        var tokens = post("google", Map.of("credential", "native"), 200);
        assertEquals(200, request("users/me",null,tokens.get("accessToken").asString()).statusCode());
        post("refresh", Map.of("refreshToken", tokens.get("refreshToken").asString()), 200);
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE google_subject='native-sub'",Integer.class));
        when(google.verifyMobile("bad")).thenThrow(new UnauthorizedException());
        post("google", Map.of("credential","bad"), 401);
    }

    @Test
    void googleDeletionUsesTheMatchingWebOrMobileVerifier() throws Exception {
        var identity = new GoogleIdentity.Identity("web-close", "close.web@gmail.com", "Alex");
        when(google.verify("test")).thenReturn(identity);
        when(google.verify("web-proof")).thenReturn(identity);
        String access = json.readTree(signIn().body()).get("accessToken").asString();
        var body = Map.of("confirmation", "DELETE", "credential", "web-proof");
        var deletion = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/users/me/delete"))
                .header("X-Loopify-Web", "1").header("Content-Type", "application/json")
                .header("Authorization", "Bearer " + access)
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))).build();
        assertEquals(204, client.send(deletion, HttpResponse.BodyHandlers.ofString()).statusCode());
        assertEquals(401, request("users/me", null, access).statusCode());

        var mobile = new GoogleIdentity.Identity("mobile-close", "close.mobile@gmail.com", "Mei");
        when(google.verifyMobile("native")).thenReturn(mobile);
        String token = post("google", Map.of("credential", "native"), 200).get("accessToken").asString();
        var nativeBody = Map.of("confirmation", "DELETE", "credential", "native");
        assertEquals(204, request("users/me/delete", nativeBody, token).statusCode());
    }

    @Test
    void googleSignUpAndReturnWithoutImplicitLinking() throws Exception {
        when(google.verify("test")).thenReturn(new GoogleIdentity.Identity("sub1","member@gmail.com","Mei"));
        var response = signIn();
        assertEquals(200,response.statusCode());
        assertTrue(response.headers().firstValue("Set-Cookie").orElseThrow().contains("HttpOnly"));
        String access = json.readTree(response.body()).get("accessToken").asString();
        var profile = json.readTree(request("users/me",null,access).body());
        assertEquals("Mei",profile.get("displayName").asString());
        assertEquals("USER",profile.get("roles").get(0).asString());
        assertEquals(200,signIn().statusCode());
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE google_subject='sub1'",Integer.class));
        jdbc.update("UPDATE users SET account_status='SUSPENDED' WHERE google_subject='sub1'");
        assertEquals(401, signIn().statusCode());
        register("local@gmail.com");
        when(google.verify("test")).thenReturn(new GoogleIdentity.Identity("sub2","local@gmail.com","Local"));
        assertEquals(409,signIn().statusCode());
        when(google.verify("test")).thenThrow(new UnauthorizedException());
        assertEquals(401,signIn().statusCode());
    }
}
