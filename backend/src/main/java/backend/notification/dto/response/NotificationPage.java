package backend.notification.dto.response;

import java.time.Instant;
import java.util.List;

public record NotificationPage(List<Entry> items, boolean more, long unread) {
    public record Entry(long id, String type, String title, String body, String destination,
                        Long target, Instant readAt, Instant createdAt) {}
}
