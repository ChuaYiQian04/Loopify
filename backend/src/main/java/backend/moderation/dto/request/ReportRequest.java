package backend.moderation.dto.request;

import jakarta.validation.constraints.*;

public record ReportRequest(@Positive Long userId, @Positive Long listingId, @NotNull Reason reason,
                            @NotBlank @Size(max=2000) String details) {
    public enum Reason { SPAM, SCAM, PROHIBITED_ITEM, HARASSMENT, OTHER }
}
