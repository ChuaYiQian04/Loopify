package backend.listing.dto.response;

import java.math.BigDecimal;
import java.util.List;

public record OwnedListingResponse(
        long id, String title, String description, long categoryId, String condition,
        BigDecimal price, String city, String stateRegion, boolean courier, boolean pickup,
        BigDecimal courierFee, String status, long version, boolean hidden, List<String> images
) {}
