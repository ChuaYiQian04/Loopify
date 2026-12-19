package backend.admin.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record AdminPage<T>(List<T> items, boolean more) {
    public record Member(long id, String name, String status, boolean admin, long version, Instant joined) {}
    public record Listing(long id, String title, String seller, String description, String image, String status,
                          String visibility, BigDecimal price, long version, boolean own) {}
    public record Order(long id, String buyer, String seller, String status, BigDecimal total, Instant placed) {}
    public record Payment(long id, long orderId, String reference, String method, BigDecimal amount,
                          String status, String refund, Instant created) {}
    public record Activity(long id, Long actorId, String actor, String action, String resource,
                           Long resourceId, String reason, Instant created) {}
}
