package backend.review.controller;

import backend.review.dto.request.ReviewRequest;
import backend.review.dto.response.RatingResponse;
import backend.review.service.ReviewService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api")
public class ReviewController {
    private final ReviewService reviews;

    @PostMapping("/orders/{id}/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    public void submit(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                       @Valid @RequestBody ReviewRequest input) {
        reviews.submit(Long.parseLong(jwt.getSubject()), id, input);
    }

    @GetMapping("/reviews/{userId}")
    public RatingResponse ratings(@PathVariable long userId) {
        return reviews.ratings(userId);
    }
}
