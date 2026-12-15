package backend.offer.dto.response;

import java.math.BigDecimal;
import java.time.Instant;

public record OfferResponse(long id, BigDecimal amount, long proposer, String status,
                            Instant expiresAt, long version) {}
