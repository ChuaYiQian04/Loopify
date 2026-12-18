package backend.fulfilment.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ShipmentRequest(
        @NotBlank @Size(max = 100) String courier,
        @NotBlank @Size(max = 100) String tracking
) {}
