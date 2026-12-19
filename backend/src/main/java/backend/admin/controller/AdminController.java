package backend.admin.controller;

import backend.admin.dto.request.ModerationRequest;
import backend.admin.dto.response.AdminOverview;
import backend.admin.dto.response.AdminPage;
import backend.admin.repository.AdminRepository;
import backend.admin.service.AdminService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {
    private final AdminService service;
    private final AdminRepository records;

    @GetMapping("/overview")
    public AdminOverview overview(@RequestParam(defaultValue="7") int days) {
        return service.overview(days);
    }

    public enum Section { users, listings, orders, payments, activity }

    @GetMapping("/records/{section}")
    public AdminPage<?> page(@AuthenticationPrincipal Jwt jwt, @PathVariable Section section,
                            @RequestParam(defaultValue="") @Size(max=100) String q,
                            @RequestParam(defaultValue="") @Size(max=32) String status,
                            @RequestParam(defaultValue="0") @Min(0) int page) {
        String search = q.strip();
        return switch (section) {
            case users -> records.members(search,status,page);
            case listings -> records.listings(Long.parseLong(jwt.getSubject()),search,status,page);
            case orders -> records.orders(search,status,page);
            case payments -> records.payments(search,status,page);
            case activity -> records.activity(search,status,page);
        };
    }

    @PostMapping("/users/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void account(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                        @Valid @RequestBody ModerationRequest input) {
        service.account(Long.parseLong(jwt.getSubject()),id,input);
    }

    @PostMapping("/listings/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void listing(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                        @Valid @RequestBody ModerationRequest input) {
        service.listing(Long.parseLong(jwt.getSubject()),id,input);
    }
}
