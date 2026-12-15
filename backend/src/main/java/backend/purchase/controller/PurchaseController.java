package backend.purchase.controller;

import backend.common.dto.ApiErrorResponse;
import backend.purchase.dto.request.CheckoutRequest;
import backend.purchase.dto.response.*;
import backend.purchase.service.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class PurchaseController {
    private final PurchaseService purchases;
    private final ReservationExpiry expiry;

    @GetMapping("/cart")
    public List<CartItem> cart(@AuthenticationPrincipal Jwt jwt) {
        return purchases.cart(Long.parseLong(jwt.getSubject()));
    }

    @PutMapping("/cart/{listing}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void add(@AuthenticationPrincipal Jwt jwt, @PathVariable long listing) {
        purchases.add(Long.parseLong(jwt.getSubject()), listing);
    }

    @DeleteMapping("/cart/{listing}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@AuthenticationPrincipal Jwt jwt, @PathVariable long listing) {
        purchases.remove(Long.parseLong(jwt.getSubject()), listing);
    }

    @PostMapping("/checkout")
    public List<OrderResponse> checkout(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CheckoutRequest input) {
        long buyer = Long.parseLong(jwt.getSubject());
        expiry.expire(buyer);
        return purchases.checkout(buyer, input);
    }

    @GetMapping("/orders")
    public List<OrderResponse> orders(@AuthenticationPrincipal Jwt jwt) {
        long buyer = Long.parseLong(jwt.getSubject());
        expiry.expire(buyer);
        return purchases.orders(buyer);
    }

    @PostMapping("/orders/{id}/cancel")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        purchases.release(id, Long.parseLong(jwt.getSubject()));
    }

    @ExceptionHandler(CheckoutConflict.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    public ApiErrorResponse changed(CheckoutConflict error) {
        return new ApiErrorResponse(409,"CART_CHANGED",error.getMessage());
    }
}
