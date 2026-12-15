package backend.user.dto.request;

import jakarta.validation.constraints.*;
import java.time.LocalDateTime;

public record AddressRequest(
        @NotBlank @Size(max = 40) String label,
        @NotBlank @Size(max = 100) String recipientName,
        @NotBlank @Size(max = 32) String phone,
        @NotBlank @Size(max = 255) String line1,
        @Size(max = 255) String line2,
        @NotBlank @Size(max = 100) String city,
        @NotBlank @Size(max = 100) String stateRegion,
        @NotBlank @Size(max = 20) String postalCode,
        @NotBlank @Size(min = 2, max = 2) String countryCode,
        LocalDateTime updatedAt
) {}
