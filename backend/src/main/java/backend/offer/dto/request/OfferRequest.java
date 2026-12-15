package backend.offer.dto.request;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record OfferRequest(
        @NotNull Action action,
        @Positive @Digits(integer=10, fraction=2) BigDecimal amount,
        @Positive Long offerId,
        @PositiveOrZero Long version,
        @Size(max=500) String note
) {
    public enum Action { PROPOSE, COUNTER, ACCEPT, REJECT, WITHDRAW }
}
