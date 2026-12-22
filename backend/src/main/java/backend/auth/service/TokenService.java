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
    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final JwtEncoder jwtEncoder;
    private final AuthProperties properties;
    private final SecureRandom random = new SecureRandom();

    @Transactional
    public TokenResponse startSession(Long userId) {
        // Serialize login with suspension after password verification.
        userRepository.lockActiveId(userId).orElseThrow(UnauthorizedException::new);
        return issue(userId, UUID.randomUUID(), now().plus(properties.refreshTokenExpiration()));
    }

    @Transactional
    public Optional<TokenResponse> refresh(String value) {
        RefreshToken token = lock(value);
        if (token == null)
            return Optional.empty();
        var now = now();
        if (!token.usableAt(now)
                || !userRepository.findById(token.getUserId()).orElseThrow().active()) {
            // Return normally so the revocation commits even on a rejected replay.
            refreshTokenRepository.revoke(token.getFamilyId(), now);
            return Optional.empty();
        }
        token.revoke(now);
        return Optional.of(issue(token.getUserId(), token.getFamilyId(), token.getExpiresAt()));
    }

    @Transactional
    public void logout(String value) {
        RefreshToken token = lock(value);
        if (token != null)
            refreshTokenRepository.revoke(token.getFamilyId(), now());
    }

    private RefreshToken lock(String value) {
        byte[] hash = digest(value);
        // Serialize rotations and revocation across all generations of a session.
        return refreshTokenRepository.owner(hash).flatMap(userRepository::lockById)
                .flatMap(user -> refreshTokenRepository.findByTokenHash(hash)).orElse(null);
    }

    private TokenResponse issue(Long userId, UUID family, LocalDateTime deadline) {
        String refresh = newSecret();
        refreshTokenRepository.save(new RefreshToken(userId, digest(refresh), family, deadline));
        Instant now = Instant.now();
        Instant expires = now.plus(properties.accessTokenExpiration());
        if (deadline.toInstant(ZoneOffset.UTC).isBefore(expires))
            expires = deadline.toInstant(ZoneOffset.UTC);
        var claims = JwtClaimsSet.builder().issuer("loopify").subject(userId.toString())
                .issuedAt(now).expiresAt(expires).id(UUID.randomUUID().toString())
                .claim("sid", family.toString()).build();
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
