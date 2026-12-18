package backend.review.dto.request;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record ReviewRequest(
        @NotNull @Min(1) @Max(5) @Digits(integer = 1, fraction = 0) BigDecimal rating,
        @Size(max = 2000) String comment) {}
