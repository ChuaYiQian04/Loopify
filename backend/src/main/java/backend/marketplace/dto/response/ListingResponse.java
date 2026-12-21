package backend.marketplace.dto.response;

import java.math.BigDecimal;
import java.time.Instant;

public record ListingResponse(
        long id,
        String title,
        String details,
        BigDecimal price,
        String city,
        String condition,
        long sellerId,
        String seller,
        String sellerBio,
        String avatar,
        Instant createdAt,
        String image,
        String stateRegion,
        boolean pickup,
        boolean courier,
        BigDecimal courierFee,
        boolean saved,
        String categorySlug,
        long views
) {}
