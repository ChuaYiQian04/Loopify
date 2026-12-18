package backend.review.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record RatingResponse(long count, BigDecimal average, List<Entry> recent) {
    public record Entry(String reviewer, int rating, String comment, Instant createdAt) {}
}
