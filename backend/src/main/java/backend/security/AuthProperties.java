package backend.security;

import org.springframework.boot.context.properties.ConfigurationProperties;
import java.time.Duration;

@ConfigurationProperties("app.auth")
public record AuthProperties(Duration accessTokenExpiration, Duration refreshTokenExpiration, String jwtSecret) {
    public AuthProperties {
        if (accessTokenExpiration == null || refreshTokenExpiration == null
                || accessTokenExpiration.toSeconds() < 1 || refreshTokenExpiration.toSeconds() < 1) {
            throw new IllegalArgumentException("Token durations must be at least one second");
        }
    }

    @Override
    public String toString() {
        return "AuthProperties[accessTokenExpiration=" + accessTokenExpiration
                + ", refreshTokenExpiration=" + refreshTokenExpiration + ", jwtSecret=<redacted>]";
    }
}
