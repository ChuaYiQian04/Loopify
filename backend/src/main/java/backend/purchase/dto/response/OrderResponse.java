package backend.purchase.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record OrderResponse(long id, String seller, String status, String method, String destination,
                            BigDecimal subtotal, BigDecimal shipping, BigDecimal total, Instant due,
                            List<Item> items, String buyer, Instant placedAt, Instant paidAt, Instant completedAt,
                            String recipient, String phone, Delivery delivery, boolean reviewed,
                            Review myReview, Review receivedReview) {
    public record Review(int rating, String comment, Instant createdAt) {}
    public record Delivery(String status, String courier, String tracking, Instant shippedAt,
                           Instant readyAt, Instant confirmedAt) {}
    public record Item(String title, BigDecimal price) {}
}
