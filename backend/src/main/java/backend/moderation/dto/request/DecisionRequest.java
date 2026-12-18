package backend.moderation.dto.request;

import jakarta.validation.constraints.*;

public record DecisionRequest(@NotNull Action action, @NotNull @PositiveOrZero Long version,
                              @Size(max=2000) String note) {
    public enum Action { CLAIM, DISMISS, RESOLVE, HIDE_LISTING, WARN_USER }
}
