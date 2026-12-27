package backend.auth.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SetPasswordRequest(@NotBlank @Size(min = 12, max = 72) String password, @NotBlank @Size(max = 8192) String credential) {}
