package backend.marketplace.dto.response;

public record CategoryResponse(
        String slug,
        String name,
        long count,
        String cover
) {}
