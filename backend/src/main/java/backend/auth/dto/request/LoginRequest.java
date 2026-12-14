package backend.auth.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank @Email(message = "Enter a valid email address.") @Size(max = 254) String email,
        @NotBlank @Size(max = 72) String password
) {}
