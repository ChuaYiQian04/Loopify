package backend.payment.dto.request;

import jakarta.validation.constraints.NotNull;

public record SimulationRequest(@NotNull Outcome outcome) {
    public enum Outcome { SUCCEEDED, FAILED }
}
