package backend.auth.controller;

import backend.auth.dto.request.LoginRequest;
import backend.auth.dto.request.GoogleRequest;
import backend.auth.service.GoogleIdentity;
import backend.auth.dto.response.TokenResponse;
import backend.auth.service.AuthService;
import backend.common.exception.UnauthorizedException;
import backend.security.AuthProperties;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;

// The custom header forces a CORS preflight for cross-origin cookie requests.
@RestController
@RequestMapping(value = "/api/auth/web", headers = "X-Loopify-Web=1")
@RequiredArgsConstructor
public class WebSessionController {
    private static final String COOKIE = "loopify_refresh";
    private final AuthService authService;
    private final AuthProperties properties;
    private final GoogleIdentity google;

    @GetMapping("/providers")
    java.util.Map<String, String> providers() {
        return java.util.Map.of("googleClientId", google.clientId());
    }

    @PostMapping("/google")
    ResponseEntity<Access> google(@Valid @RequestBody GoogleRequest input, HttpServletRequest request) {
        var login = authService.googleWeb(google.verify(input.credential()));
        return issue(login.tokens(), request, login.admin());
    }

    public record Access(String accessToken, long expiresIn) {}

    @PostMapping("/login")
    ResponseEntity<Access> login(@Valid @RequestBody LoginRequest input, HttpServletRequest request) {
        var login = authService.loginWeb(input);
        return issue(login.tokens(), request, login.admin());
    }

    @PostMapping("/refresh")
    ResponseEntity<Access> refresh(@CookieValue(name = COOKIE, defaultValue = "") String token,
                                   HttpServletRequest request) {
        if (!valid(token)) throw new UnauthorizedException();
        boolean admin = token.startsWith(ADMIN_PREFIX);
        return issue(authService.refreshWeb(secret(token), admin), request, admin);
    }

    @PostMapping("/logout")
    ResponseEntity<Void> logout(@CookieValue(name = COOKIE, defaultValue = "") String token,
                                HttpServletRequest request) {
        if (valid(token)) authService.logoutWeb(secret(token), token.startsWith(ADMIN_PREFIX));
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookie("", request)).build();
    }

    private static final String ADMIN_PREFIX = "admin.";

    private boolean valid(String token) {
        return secret(token).matches("[A-Za-z0-9_-]{43}");
    }

    private String secret(String token) {
        return token.startsWith(ADMIN_PREFIX) ? token.substring(ADMIN_PREFIX.length()) : token;
    }

    private ResponseEntity<Access> issue(TokenResponse pair, HttpServletRequest request, boolean admin) {
        String value = (admin ? ADMIN_PREFIX : "") + pair.refreshToken();
        return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE, cookie(value, request))
                .body(new Access(pair.accessToken(), pair.expiresIn()));
    }

    private String cookie(String value, HttpServletRequest request) {
        return ResponseCookie.from(COOKIE, value).httpOnly(true).sameSite("Strict")
                .secure(request.isSecure() || !java.util.Set.of("localhost", "127.0.0.1").contains(request.getServerName()))
                .path("/api/auth/web").maxAge(value.isEmpty() ? Duration.ZERO : properties.refreshTokenExpiration())
                .build().toString();
    }
}
