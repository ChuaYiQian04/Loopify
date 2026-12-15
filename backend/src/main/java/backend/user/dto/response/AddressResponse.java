package backend.user.dto.response;

import java.time.LocalDateTime;

public record AddressResponse(
        long id, String label, String recipientName, String phone,
        String line1, String line2, String city, String stateRegion,
        String postalCode, String countryCode, LocalDateTime updatedAt
) {}
