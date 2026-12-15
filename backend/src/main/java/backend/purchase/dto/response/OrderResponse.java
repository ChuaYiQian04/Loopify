package backend.purchase.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record OrderResponse(long id, String seller, String status, String method, String destination,
                            BigDecimal subtotal, BigDecimal shipping, BigDecimal total, Instant due,
                            List<Item> items) {
    public record Item(String title, BigDecimal price) {}
}
