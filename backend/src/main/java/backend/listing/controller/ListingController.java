package backend.listing.controller;

import backend.listing.dto.request.ListingRequest;
import backend.listing.dto.response.OwnedListingResponse;
import backend.listing.service.ListingService;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api")
public class ListingController {
    private final ListingService service;

    public ListingController(ListingService service) {
        this.service = service;
    }

    @GetMapping("/users/me/listings")
    public List<OwnedListingResponse> mine(@AuthenticationPrincipal Jwt jwt) {
        return service.mine(Long.parseLong(jwt.getSubject()));
    }

    @PostMapping(value="/listings", consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public long create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestPart("listing") ListingRequest input,
                       @RequestPart(value="photos", required=false) List<MultipartFile> photos) {
        return service.save(Long.parseLong(jwt.getSubject()), null, input, photos == null ? List.of() : photos);
    }

    @PutMapping(value="/listings/{id}", consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    public long update(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                       @Valid @RequestPart("listing") ListingRequest input,
                       @RequestPart(value="photos", required=false) List<MultipartFile> photos) {
        return service.save(Long.parseLong(jwt.getSubject()), id, input, photos == null ? List.of() : photos);
    }

    @DeleteMapping("/listings/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@AuthenticationPrincipal Jwt jwt, @PathVariable long id, @RequestParam long version) {
        service.remove(Long.parseLong(jwt.getSubject()), id, version);
    }

    @GetMapping("/listings/{id}/photos")
    public List<String> gallery(@PathVariable long id) {
        return service.gallery(id);
    }

    @GetMapping("/media/{key}")
    public ResponseEntity<Resource> photo(@AuthenticationPrincipal Jwt jwt, @PathVariable String key) {
        return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).cacheControl(CacheControl.noStore())
                .body(service.photo(jwt == null ? null : Long.valueOf(jwt.getSubject()), key));
    }
}
