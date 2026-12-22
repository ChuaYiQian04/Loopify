package backend.auth.service;

import backend.common.exception.UnauthorizedException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Locale;

@Component
public class GoogleIdentity {
    public record Identity(String subject, String email, String name) {}

    private final String clientId;
    private final JwtDecoder verifier;

    public GoogleIdentity(@Value("${app.google.client-id}") String clientId) {
        this.clientId = clientId.strip();
        this.verifier = NimbusJwtDecoder.withJwkSetUri("https://www.googleapis.com/oauth2/v3/certs").build();
    }

    public String clientId() {
        return clientId;
    }

    public Identity verify(String credential) {
        if (clientId.isEmpty()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        try {
            return validate(verifier.decode(credential));
        } catch (BadJwtException | IllegalArgumentException ex) {
            throw new UnauthorizedException();
        } catch (JwtException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        }
    }

    Identity validate(Jwt jwt) {
        String issuer = jwt.getClaimAsString("iss");
        String subject = jwt.getSubject();
        String email = jwt.getClaimAsString("email");
        String domain = jwt.getClaimAsString("hd");
        String presenter = jwt.getClaimAsString("azp");
        if (!("https://accounts.google.com".equals(issuer) || "accounts.google.com".equals(issuer))
                || jwt.getAudience() == null || !jwt.getAudience().contains(clientId)
                || (presenter != null && !clientId.equals(presenter))
                || jwt.getExpiresAt() == null || !jwt.getExpiresAt().isAfter(Instant.now())
                || subject == null || !subject.matches("[!-~]{1,255}")
                || !Boolean.TRUE.equals(jwt.getClaim("email_verified"))
                || email == null || !email.matches("[^@\\s]+@[^@\\s]+")
                || !(email.toLowerCase(Locale.ROOT).endsWith("@gmail.com") || (domain != null && !domain.isBlank()))) {
            throw new UnauthorizedException();
        }
        String name = jwt.getClaimAsString("name");
        if (name == null || name.isBlank()) name = "Loopify member";
        name = name.strip();
        if (name.codePointCount(0, name.length()) > 80) name = name.substring(0, name.offsetByCodePoints(0, 80));
        return new Identity(subject, email, name);
    }
}
