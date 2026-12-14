package backend.security;

import backend.auth.repository.RefreshTokenRepository;
import backend.common.dto.ApiErrorResponse;
import backend.user.entity.User;
import backend.user.repository.UserRepository;
import backend.user.repository.UserRoleRepository;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.*;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.time.*;
import java.util.*;

@Configuration
public class SecurityConfig {
    @Bean
    PasswordEncoder passwords() {
        return new DelegatingPasswordEncoder("bcrypt", Map.of("bcrypt", new BCryptPasswordEncoder(12)));
    }

    @Bean
    @ConditionalOnWebApplication
    SecurityFilterChain api(HttpSecurity http, UserRepository userRepository, UserRoleRepository userRoleRepository,
                            RefreshTokenRepository refreshTokenRepository, ObjectMapper json) throws Exception {
        AuthenticationEntryPoint unauthorized = (request, response, exception) -> {
            response.setHeader("WWW-Authenticate", "Bearer");
            writeError(response, json, ApiErrorResponse.unauthorized());
        };
        AccessDeniedHandler forbidden = (request, response, exception) ->
                writeError(response, json, ApiErrorResponse.forbidden());

        return http
                .exceptionHandling(errors -> errors.authenticationEntryPoint(unauthorized).accessDeniedHandler(forbidden))
                // API accepts explicit bearer headers and JSON bodies only, no cookie credentials.
                .csrf(csrf -> csrf.disable())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .requestCache(c -> c.disable())
                .logout(l -> l.disable())
                .authorizeHttpRequests(a -> a
                        .requestMatchers(org.springframework.http.HttpMethod.POST, "/api/auth/register",
                                "/api/auth/login", "/api/auth/refresh", "/api/auth/logout").permitAll()
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")
                        .anyRequest().authenticated())
                .oauth2ResourceServer(o -> o.authenticationEntryPoint(unauthorized)
                        .accessDeniedHandler(forbidden).jwt(j -> j.jwtAuthenticationConverter(jwt -> {
                    Long id = Long.valueOf(jwt.getSubject());
                    UUID family = UUID.fromString(jwt.getClaimAsString("sid"));
                    if (jwt.getExpiresAt() == null || !jwt.getExpiresAt().isAfter(Instant.now())
                            || !refreshTokenRepository.existsByUserIdAndFamilyIdAndRevokedAtIsNullAndExpiresAtAfter(
                                    id, family, LocalDateTime.now(ZoneOffset.UTC))
                            || userRepository.findById(id).filter(User::active).isEmpty()) {
                        throw new InvalidBearerTokenException("Session unavailable");
                    }
                    var authorities = userRoleRepository.codes(id).stream()
                            .map(code -> new SimpleGrantedAuthority("ROLE_" + code)).toList();
                    return new JwtAuthenticationToken(jwt, authorities);
                })))
                .build();
    }

    private static void writeError(HttpServletResponse response, ObjectMapper json, ApiErrorResponse error)
            throws IOException {
        response.setStatus(error.status());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        json.writeValue(response.getOutputStream(), error);
    }
}
