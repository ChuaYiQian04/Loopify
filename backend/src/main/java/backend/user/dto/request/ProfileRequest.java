package backend.user.dto.request;

import jakarta.validation.constraints.*;

public record ProfileRequest(
        @NotBlank @Size(max = 80) String displayName,
        @Size(max = 32) String phone,
        @Size(max = 500) String bio,
        @NotNull @PositiveOrZero Long version,
        Boolean removeAvatar
) {}
