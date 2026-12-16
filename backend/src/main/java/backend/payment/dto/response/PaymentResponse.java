package backend.payment.dto.response;

import java.math.BigDecimal;
import java.time.Instant;

public record PaymentResponse(String reference, int attempt, String method, BigDecimal amount, String currency,
                              String status, String refund, Instant createdAt, Instant processedAt, Instant refundedAt) {}
