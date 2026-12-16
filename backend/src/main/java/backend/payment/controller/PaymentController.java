package backend.payment.controller;

import backend.payment.dto.request.*;
import backend.payment.dto.response.PaymentResponse;
import backend.payment.service.PaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/orders/{id}/payments")
@RequiredArgsConstructor
public class PaymentController {
    private final PaymentService service;

    @GetMapping
    public List<PaymentResponse> history(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        return service.history(Long.parseLong(jwt.getSubject()),id);
    }

    @PostMapping
    public PaymentResponse start(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                                 @Valid @RequestBody PaymentRequest input) {
        return checked(service.start(Long.parseLong(jwt.getSubject()),id,input));
    }

    @PostMapping("/{reference}/result")
    public PaymentResponse result(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                                  @PathVariable String reference, @Valid @RequestBody SimulationRequest input) {
        return checked(service.result(Long.parseLong(jwt.getSubject()),id,reference,input));
    }

    @PostMapping("/{reference}/refund")
    public PaymentResponse refund(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                                  @PathVariable String reference) {
        return service.requestRefund(Long.parseLong(jwt.getSubject()),id,reference);
    }

    @PostMapping("/{reference}/refund/result")
    public PaymentResponse refundResult(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                                        @PathVariable String reference, @Valid @RequestBody SimulationRequest input) {
        return service.refundResult(Long.parseLong(jwt.getSubject()),id,reference,input);
    }

    private PaymentResponse checked(PaymentResponse result) {
        if (result == null) throw new ResponseStatusException(HttpStatus.CONFLICT);
        return result;
    }
}
