package backend.security;

import backend.auth.repository.RefreshTokenRepository;
import backend.user.entity.User;
import backend.user.repository.UserRepository;
import backend.user.repository.UserRoleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

import java.time.*;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class SessionAuthentication {
    private final RefreshTokenRepository tokens;
    private final UserRepository users;
    private final UserRoleRepository roles;

    public boolean active(Jwt jwt) {
        long id = Long.parseLong(jwt.getSubject());
        UUID family = UUID.fromString(jwt.getClaimAsString("sid"));
        return jwt.getExpiresAt() != null && jwt.getExpiresAt().isAfter(Instant.now())
                && tokens.existsByUserIdAndFamilyIdAndRevokedAtIsNullAndExpiresAtAfter(
                        id, family, LocalDateTime.now(ZoneOffset.UTC))
                && users.findById(id).filter(User::active).isPresent();
    }

    public JwtAuthenticationToken authenticate(Jwt jwt) {
        if (!active(jwt)) throw new InvalidBearerTokenException("Session unavailable");
        var authorities = roles.codes(Long.valueOf(jwt.getSubject())).stream()
                .map(code -> new SimpleGrantedAuthority("ROLE_" + code)).toList();
        return new JwtAuthenticationToken(jwt, authorities);
    }
}
