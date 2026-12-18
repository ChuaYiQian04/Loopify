package backend.fulfilment.controller;

import backend.fulfilment.dto.request.ShipmentRequest;
import backend.fulfilment.service.FulfilmentService;
import backend.purchase.dto.response.OrderResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
public class FulfilmentController {
    private final FulfilmentService fulfilment;

    @GetMapping("/sales")
    public List<OrderResponse> sales(@AuthenticationPrincipal Jwt jwt) {
        return fulfilment.sales(Long.parseLong(jwt.getSubject()));
    }

    @PostMapping("/{id}/ship")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void ship(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                     @Valid @RequestBody ShipmentRequest shipment) {
        fulfilment.dispatch(Long.parseLong(jwt.getSubject()), id, shipment);
    }

    @PostMapping("/{id}/ready")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void ready(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        fulfilment.dispatch(Long.parseLong(jwt.getSubject()), id, null);
    }

    @PostMapping("/{id}/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void confirm(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        fulfilment.confirm(Long.parseLong(jwt.getSubject()), id);
    }
}
