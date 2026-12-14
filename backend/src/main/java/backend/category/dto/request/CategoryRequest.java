package backend.category.dto.request;

import jakarta.validation.constraints.*;

public record CategoryRequest(
        @NotBlank @Size(max = 100) String name,
        @Positive Long parentId,
        @NotNull Boolean active,
        @PositiveOrZero long version
) {}
