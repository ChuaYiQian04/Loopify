package backend.auth.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DisconnectGoogleRequest(@NotBlank @Size(max = 72) String currentPassword) {}
