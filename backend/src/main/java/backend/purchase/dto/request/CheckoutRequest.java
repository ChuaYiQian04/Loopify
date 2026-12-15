package backend.purchase.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record CheckoutRequest(@NotNull UUID key, @NotEmpty @Size(max=50) List<@Valid @NotNull Line> items,
                              @NotEmpty @Size(max=50) List<@Valid @NotNull Delivery> deliveries) {
    public enum Method { COURIER, SELF_PICKUP }

    public record Line(@Positive long listingId, @NotNull @PositiveOrZero Long version,
                       @NotNull @Positive @Digits(integer=10, fraction=2) BigDecimal price, @Positive Long offerId) {}

    public record Delivery(@Positive long sellerId, @NotNull Method method, @Positive Long addressId,
                           LocalDateTime addressUpdatedAt, @Size(max=500) String pickupLocation) {}
}
