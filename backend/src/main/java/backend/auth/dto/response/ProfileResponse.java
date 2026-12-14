package backend.auth.dto.response;

import java.util.List;

public record ProfileResponse(
        long id,
        String email,
        String displayName,
        List<String> roles
) {}
