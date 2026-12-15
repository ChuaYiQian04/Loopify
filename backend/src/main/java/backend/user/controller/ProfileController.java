package backend.user.controller;

import backend.user.dto.request.ProfileRequest;
import backend.user.dto.response.ProfileResponse;
import backend.user.service.ProfileService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ProfileController {
    private final ProfileService service;

    @GetMapping("/users/me")
    public ProfileResponse me(@AuthenticationPrincipal Jwt jwt) {
        return service.current(Long.parseLong(jwt.getSubject()));
    }

    @PutMapping(value = "/users/me", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProfileResponse update(@AuthenticationPrincipal Jwt jwt,
                                  @Valid @RequestPart("profile") ProfileRequest profile,
                                  @RequestPart(value = "avatar", required = false) MultipartFile avatar) {
        return service.update(Long.parseLong(jwt.getSubject()), profile, avatar);
    }

    @GetMapping("/avatars/{key}")
    public ResponseEntity<Resource> avatar(@PathVariable String key) {
        return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).cacheControl(CacheControl.noStore())
                .body(service.avatar(key));
    }
}
