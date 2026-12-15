package backend.chat.dto.request;

import jakarta.validation.constraints.*;
import java.util.UUID;

public record MessageRequest(@NotNull UUID key, @NotBlank @Size(max = 5000) String body) {}
