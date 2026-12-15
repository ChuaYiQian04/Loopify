package backend.purchase.dto.response;

import java.math.BigDecimal;

public record CartItem(long listingId, long sellerId, String seller, String title, String image,
                       String itemCondition, long version, BigDecimal price, Long offerId,
                       boolean courier, boolean pickup, BigDecimal courierFee, boolean available) {}
