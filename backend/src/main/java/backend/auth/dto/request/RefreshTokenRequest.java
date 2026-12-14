package backend.auth.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record RefreshTokenRequest(
        @NotNull @Pattern(regexp = "[A-Za-z0-9_-]{43}", message = "Invalid refresh token format.") String refreshToken
) {}
