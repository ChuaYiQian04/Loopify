package backend.payment.dto.request;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record PaymentRequest(@NotNull UUID key, @NotNull Method method) {
    public enum Method { SIMULATED_CARD, SIMULATED_BANK, SIMULATED_WALLET }
}
