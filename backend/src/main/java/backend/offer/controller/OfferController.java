package backend.offer.controller;

import backend.offer.dto.request.OfferRequest;
import backend.offer.service.OfferService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/conversations/{id}/offers")
@RequiredArgsConstructor
public class OfferController {
    private final OfferService offers;

    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void act(@AuthenticationPrincipal Jwt jwt, @PathVariable long id, @Valid @RequestBody OfferRequest input) {
        if (!offers.act(Long.parseLong(jwt.getSubject()),id,input)) throw new ResponseStatusException(HttpStatus.CONFLICT);
    }
}
