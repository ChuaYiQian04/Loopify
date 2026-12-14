package backend.marketplace.controller;

import backend.marketplace.dto.request.ListingSearchRequest;
import backend.marketplace.dto.response.CatalogueResponse;
import backend.marketplace.service.MarketplaceService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/listings")
public class MarketplaceController {
    private final MarketplaceService service;

    public MarketplaceController(MarketplaceService service) {
        this.service = service;
    }

    @GetMapping
    public CatalogueResponse browse(@AuthenticationPrincipal Jwt jwt,
                                    @ModelAttribute ListingSearchRequest search) {
        return service.browse(jwt == null ? null : Long.valueOf(jwt.getSubject()), search);
    }

    @PutMapping("/{id}/favourite")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void save(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        service.save(Long.parseLong(jwt.getSubject()), id);
    }

    @DeleteMapping("/{id}/favourite")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        service.remove(Long.parseLong(jwt.getSubject()), id);
    }

    @PostMapping("/{id}/views")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void view(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        service.view(Long.parseLong(jwt.getSubject()), id);
    }
}
