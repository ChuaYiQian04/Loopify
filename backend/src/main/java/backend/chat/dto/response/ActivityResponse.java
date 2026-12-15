package backend.chat.dto.response;

import java.math.BigDecimal;
import java.time.Instant;

public record ActivityResponse(long id, Long actor, String type, String text, BigDecimal amount,
                               Long offerId, Integer sequence, Instant at) {}
