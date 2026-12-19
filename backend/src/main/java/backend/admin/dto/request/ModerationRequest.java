package backend.admin.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public record ModerationRequest(@NotNull Action action, @NotNull @PositiveOrZero Long version,
                                @NotNull Reason reason) {
    public enum Action { SUSPEND, REACTIVATE, HIDE, RESTORE }
    public enum Reason { SPAM, SCAM, HARASSMENT, POLICY_VIOLATION, APPEAL_APPROVED, CORRECTION }
}
