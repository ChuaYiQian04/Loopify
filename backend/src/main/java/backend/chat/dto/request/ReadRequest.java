package backend.chat.dto.request;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;

public record ReadRequest(@NotNull Instant through) {}
