package backend.auth.service;

import backend.common.exception.UnauthorizedException;
import backend.auth.dto.response.TokenResponse;
import backend.auth.entity.RefreshToken;
import backend.auth.repository.RefreshTokenRepository;
import backend.security.AuthProperties;
import backend.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;

@Service
@RequiredArgsConstructor
public class TokenService {
    private final backend.user.repository.UserRoleRepository roles;
    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final JwtEncoder jwtEncoder;
    private final AuthProperties properties;
    private final SecureRandom random = new SecureRandom();

    @Transactional
    public TokenResponse startSession(Long userId, boolean admin) {
        // Serialize login with suspension after password verification.
        userRepository.lockActiveId(userId).orElseThrow(UnauthorizedException::new);
        if (!matchesRole(userId, admin)) throw new UnauthorizedException();
        return issue(userId, UUID.randomUUID(), now().plus(properties.refreshTokenExpiration()), admin);
    }

    private boolean matchesRole(Long userId, boolean admin) {
        return roles.codes(userId).equals(List.of(admin ? "ADMIN" : "USER"));
    }

    @Transactional
    public Optional<TokenResponse> refresh(String value, boolean admin) {
        RefreshToken token = lock(value, admin);
        if (token == null)
            return Optional.empty();
        var now = now();
        if (!matchesRole(token.getUserId(), admin) || !token.usableAt(now)
                || !userRepository.findById(token.getUserId()).orElseThrow().active()) {
            // Return normally so the revocation commits even on a rejected replay.
            refreshTokenRepository.revoke(token.getFamilyId(), now);
            return Optional.empty();
        }
        token.revoke(now);
        return Optional.of(issue(token.getUserId(), token.getFamilyId(), token.getExpiresAt(), admin));
    }

    @Transactional
    public void logout(String value, boolean admin) {
        RefreshToken token = lock(value, admin);
        if (token != null)
            refreshTokenRepository.revoke(token.getFamilyId(), now());
    }

    // Keep admin refresh credentials unusable at marketplace endpoints and vice versa.
    private static byte[] sessionHash(String value, boolean admin) {
        return digest(admin ? "admin:" + value : value);
    }

    private RefreshToken lock(String value, boolean admin) {
        byte[] hash = sessionHash(value, admin);
        // Serialize rotations and revocation across all generations of a session.
        return refreshTokenRepository.owner(hash).flatMap(userRepository::lockById)
                .flatMap(user -> refreshTokenRepository.findByTokenHash(hash)).orElse(null);
    }

    private TokenResponse issue(Long userId, UUID family, LocalDateTime deadline, boolean admin) {
        String refresh = newSecret();
        refreshTokenRepository.save(new RefreshToken(userId, sessionHash(refresh, admin), family, deadline));
        Instant now = Instant.now();
        Instant expires = now.plus(properties.accessTokenExpiration());
        if (deadline.toInstant(ZoneOffset.UTC).isBefore(expires))
            expires = deadline.toInstant(ZoneOffset.UTC);
        var claims = JwtClaimsSet.builder().issuer("loopify").subject(userId.toString())
                .issuedAt(now).expiresAt(expires).id(UUID.randomUUID().toString())
                .claim("admin", admin).claim("sid", family.toString()).build();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        String access = jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return new TokenResponse(access, refresh, Duration.between(now, expires).toSeconds());
    }

    private static LocalDateTime now() {
        return LocalDateTime.now(ZoneOffset.UTC);
    }

    String newSecret() {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static byte[] digest(String value) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.US_ASCII));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
