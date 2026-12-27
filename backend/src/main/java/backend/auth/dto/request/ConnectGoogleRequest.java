package backend.auth.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ConnectGoogleRequest(@NotBlank @Size(max = 72) String currentPassword, @NotBlank @Size(max = 8192) String credential) {}
