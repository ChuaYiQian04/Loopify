package backend.auth.controller;

import backend.auth.dto.request.LoginRequest;
import backend.auth.dto.request.GoogleRequest;
import backend.auth.service.GoogleIdentity;
import backend.auth.dto.request.RefreshTokenRequest;
import backend.auth.dto.request.RegisterRequest;
import backend.user.dto.response.ProfileResponse;
import backend.auth.dto.response.TokenResponse;
import backend.auth.service.AuthService;
import backend.auth.service.PasswordRecovery;
import backend.auth.dto.request.ForgotPasswordRequest;
import backend.auth.dto.request.ResetPasswordRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AuthController {
    private final AuthService authService;
    private final PasswordRecovery recovery;
    private final GoogleIdentity google;

    @GetMapping("/auth/providers")
    public GoogleIdentity.MobileClients providers() {
        return google.mobileClients();
    }

    @PostMapping("/auth/google")
    public TokenResponse google(@Valid @RequestBody GoogleRequest input) {
        return authService.google(google.verifyMobile(input.credential()));
    }

    @PostMapping("/auth/forgot-password")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public void forgot(@Valid @RequestBody ForgotPasswordRequest input) {
        recovery.request(input.email());
    }

    @PostMapping("/auth/reset-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reset(@Valid @RequestBody ResetPasswordRequest input) {
        recovery.reset(input.token(), input.password());
    }

    @PostMapping("/auth/register")
    @ResponseStatus(HttpStatus.CREATED)
    public ProfileResponse register(@Valid @RequestBody RegisterRequest input) {
        return authService.register(input);
    }

    @PostMapping("/auth/login")
    public TokenResponse login(@Valid @RequestBody LoginRequest input) {
        return authService.login(input);
    }

    @PostMapping("/auth/refresh")
    public TokenResponse refresh(@Valid @RequestBody RefreshTokenRequest input) {
        return authService.refresh(input.refreshToken());
    }

    @PostMapping("/auth/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(@Valid @RequestBody RefreshTokenRequest input) {
        authService.logout(input.refreshToken());
    }
}
