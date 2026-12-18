package backend.moderation.dto.response;

import java.time.Instant;

public record BlockedUser(long id, String name, Instant blockedAt) {}
