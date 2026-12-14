package backend.auth.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank @Email(message = "Enter a valid email address.") @Size(max = 254) String email,
        @NotBlank @Size(min = 12, max = 72, message = "Use 12 to 72 characters.") String password,
        @NotBlank @Size(max = 80) String displayName
) {}
