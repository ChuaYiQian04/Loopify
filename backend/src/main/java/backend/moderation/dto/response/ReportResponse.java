package backend.moderation.dto.response;

import java.time.Instant;

public record ReportResponse(long id, String target, boolean listing, String reason, String details,
                             String status, Instant createdAt, Instant updatedAt, long version,
                             AdminInfo admin) {
    public record AdminInfo(long targetId, boolean assignedToMe, String note, boolean hidden, String context) {}
}
