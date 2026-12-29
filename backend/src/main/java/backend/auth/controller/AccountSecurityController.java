package backend.auth.controller;

import backend.auth.dto.request.ChangePasswordRequest;
import backend.auth.dto.request.ConnectGoogleRequest;
import backend.auth.dto.request.DisconnectGoogleRequest;
import backend.auth.dto.request.SetPasswordRequest;
import backend.auth.dto.request.DeleteAccountRequest;
import backend.auth.service.AccountSecurity;
import backend.auth.service.GoogleIdentity;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users/me")
@RequiredArgsConstructor
public class AccountSecurityController {
    private final AccountSecurity security;
    private final GoogleIdentity google;

    @GetMapping("/google-linked")
    public boolean linked(@AuthenticationPrincipal Jwt jwt) {
        return security.linked(Long.parseLong(jwt.getSubject()));
    }

    @GetMapping("/login-methods")
    public AccountSecurity.LoginMethods methods(@AuthenticationPrincipal Jwt jwt) {
        return security.methods(Long.parseLong(jwt.getSubject()));
    }

    private GoogleIdentity.Identity proof(Jwt jwt, String credential, boolean mobile) {
        return mobile && !Boolean.TRUE.equals(jwt.getClaim("admin"))
                ? google.verifyMobile(credential) : google.verify(credential);
    }

    @PostMapping("/login-methods/set-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setPassword(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody SetPasswordRequest input,
                            @RequestParam(defaultValue = "false") boolean mobile) {
        security.setPassword(Long.parseLong(jwt.getSubject()), input.password(), proof(jwt, input.credential(), mobile));
    }

    @PostMapping("/login-methods/connect")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void connect(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ConnectGoogleRequest input,
                        @RequestParam(defaultValue = "false") boolean mobile) {
        security.connect(Long.parseLong(jwt.getSubject()), input.currentPassword(), proof(jwt, input.credential(), mobile));
    }

    @PostMapping("/login-methods/disconnect")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void disconnect(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody DisconnectGoogleRequest input) {
        security.disconnect(Long.parseLong(jwt.getSubject()), input.currentPassword());
    }

    @PostMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void change(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ChangePasswordRequest input) {
        security.change(Long.parseLong(jwt.getSubject()), input);
    }

    @PostMapping("/delete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody DeleteAccountRequest input,
                       @RequestHeader(value = "X-Loopify-Web", required = false) String web) {
        var identity = input.credential() == null ? null : proof(jwt, input.credential(), !"1".equals(web));
        security.delete(Long.parseLong(jwt.getSubject()), input.password(), identity);
    }
}
