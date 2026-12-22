package backend.auth.dto.request;

import jakarta.validation.constraints.*;

public record ResetPasswordRequest(
        @NotNull @Pattern(regexp = "[A-Za-z0-9_-]{43}") String token,
        @NotBlank @Size(min = 12, max = 72, message = "Use 12 to 72 characters.") String password
) {}
