package backend.category.dto.response;

public record CategoryResponse(long id, Long parentId, String name, String slug,
                               boolean active, boolean available, long version) {}
