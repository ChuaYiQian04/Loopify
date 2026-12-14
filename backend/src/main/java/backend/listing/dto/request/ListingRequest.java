package backend.listing.dto.request;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;

public record ListingRequest(
        @NotBlank @Size(max=160) String title,
        @NotBlank @Size(max=5000) String description,
        @Positive long categoryId,
        @NotNull @Pattern(regexp="BRAND_NEW|LIKE_NEW|GOOD|FAIR|POOR") String condition,
        @NotNull @Positive @Digits(integer=10, fraction=2) BigDecimal price,
        @NotBlank @Size(max=100) String city,
        @NotBlank @Size(max=100) String stateRegion,
        boolean courier,
        boolean pickup,
        @NotNull @PositiveOrZero @Digits(integer=10, fraction=2) BigDecimal courierFee,
        @NotNull @Pattern(regexp="ACTIVE|DRAFT|INACTIVE") String status,
        @PositiveOrZero long version,
        @NotNull @Size(max=6) List<@NotBlank String> retained
) {}
