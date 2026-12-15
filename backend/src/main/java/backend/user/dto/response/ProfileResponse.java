package backend.user.dto.response;

import backend.user.entity.User;
import java.util.List;

public record ProfileResponse(
        long id, String email, String displayName, List<String> roles,
        String phone, String bio, String avatar, long version
) {
    public static ProfileResponse from(User user, List<String> roles) {
        return new ProfileResponse(user.getId(), user.getEmail(), user.getDisplayName(), roles,
                user.getPhone(), user.getBio(), user.getAvatarUrl(), user.getVersion());
    }
}
