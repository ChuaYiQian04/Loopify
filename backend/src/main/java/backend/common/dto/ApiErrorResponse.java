package backend.common.dto;

import java.util.Map;

public record ApiErrorResponse(int status, String code, String message, Map<String, String> errors) {
    public ApiErrorResponse(int status, String code, String message) {
        this(status, code, message, Map.of());
    }

    public static ApiErrorResponse unauthorized() {
        return new ApiErrorResponse(401, "UNAUTHORIZED", "Authentication failed or is required.");
    }

    public static ApiErrorResponse forbidden() {
        return new ApiErrorResponse(403, "FORBIDDEN", "You do not have permission to access this resource.");
    }
}
