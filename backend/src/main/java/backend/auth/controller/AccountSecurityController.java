package backend.auth.controller;

import backend.auth.dto.request.ChangePasswordRequest;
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

    @PostMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void change(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ChangePasswordRequest input) {
        security.change(Long.parseLong(jwt.getSubject()), input);
    }

    @PostMapping("/delete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody DeleteAccountRequest input) {
        var identity = input.credential() == null ? null : google.verifyMobile(input.credential());
        security.delete(Long.parseLong(jwt.getSubject()), input.password(), identity);
    }
}
