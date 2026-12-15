package backend.chat.dto.response;

import java.math.BigDecimal;
import java.time.Instant;

public record ConversationResponse(
        long id, long listingId, String title, BigDecimal price, boolean available,
        long buyerId, long sellerId, String name, String avatar,
        boolean blockedByMe, boolean blockedMe, long unread, String preview,
        Instant updatedAt, Instant seenThrough
) {}
