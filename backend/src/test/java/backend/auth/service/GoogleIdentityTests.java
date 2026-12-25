package backend.auth.service;

import backend.common.exception.UnauthorizedException;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;

import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class GoogleIdentityTests {
    private final GoogleIdentity google = new GoogleIdentity("loopify-client", "android-client", "ios-client");

    @Test
    void nativePresentersAreAllowedOnlyForMobileAndMustTargetTheServer() {
        for (String client : List.of("android-client", "ios-client")) {
            var jwt = claims().claim("azp", client).build();
            assertEquals("12345", google.validate(jwt, true).subject());
            assertThrows(UnauthorizedException.class, () -> google.validate(jwt));
        }
        assertThrows(UnauthorizedException.class, () -> google.validate(claims().claim("azp","other").build(), true));
        assertThrows(UnauthorizedException.class, () -> google.validate(claims().claim("azp","android-client")
                .audience(List.of("other")).build(), true));
    }

    private Jwt.Builder claims() {
        return Jwt.withTokenValue("test").header("alg","RS256").issuer("https://accounts.google.com")
                .subject("12345").audience(List.of("loopify-client")).expiresAt(Instant.now().plusSeconds(120))
                .claim("email","test@gmail.com").claim("email_verified",true);
    }

    @Test
    void checksAuthorityAudienceAndExpiry() {
        assertEquals("12345", google.validate(claims().build()).subject());
        assertEquals("person@example.org", google.validate(claims().claim("email","person@example.org")
                .claim("hd","example.org").build()).email());
        for (var invalid : List.of(claims().issuer("https://other.example.org"), claims().expiresAt(Instant.now().minusSeconds(10)),
                claims().audience(List.of("other")), claims().claim("email_verified",false),
                claims().claim("email","test@example.org"), claims().claim("azp","other"))) {
            assertThrows(UnauthorizedException.class, () -> google.validate(invalid.build()));
        }
        assertThrows(UnauthorizedException.class, () -> google.verify("malformed"));
    }
}
