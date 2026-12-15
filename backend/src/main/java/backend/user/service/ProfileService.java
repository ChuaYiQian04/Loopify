package backend.user.service;

import backend.common.exception.InvalidFieldException;
import backend.common.exception.UnauthorizedException;
import backend.common.media.PhotoStorage;
import backend.user.dto.request.ProfileRequest;
import backend.user.dto.response.ProfileResponse;
import backend.user.entity.User;
import backend.user.enums.AccountStatus;
import backend.user.repository.UserRepository;
import backend.user.repository.UserRoleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ProfileService {
    private final UserRepository users;
    private final UserRoleRepository roles;
    private final PhotoStorage photos;

    @Transactional(readOnly = true)
    public ProfileResponse current(long id) {
        User user = users.findById(id).filter(account -> account.active()).orElseThrow(UnauthorizedException::new);
        return ProfileResponse.from(user, roles.codes(id));
    }

    @Transactional
    public ProfileResponse update(long id, ProfileRequest input, MultipartFile upload) {
        User user = users.lockById(id).filter(account -> account.active()).orElseThrow(UnauthorizedException::new);
        if (user.getVersion() != input.version()) throw new ResponseStatusException(HttpStatus.CONFLICT);
        String phone = ContactDetails.phone(input.phone());
        String avatar = user.getAvatarUrl();
        boolean remove = Boolean.TRUE.equals(input.removeAvatar());
        if (remove && upload != null) {
            throw new InvalidFieldException("avatar", "Choose a new photo or remove the current one.");
        }
        if (remove || upload != null) {
            var keys = photos.replace(avatar == null ? List.of() : List.of(avatar), List.of(),
                    upload == null ? List.of() : List.of(upload));
            avatar = keys.isEmpty() ? null : keys.getFirst();
        }
        user.updateProfile(input.displayName().strip(), phone, ContactDetails.optional(input.bio()), avatar);
        users.flush();
        return ProfileResponse.from(user, roles.codes(id));
    }

    public Resource avatar(String key) {
        if (!users.existsByAvatarUrlAndAccountStatusAndDeletedAtIsNull(key, AccountStatus.ACTIVE)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return photos.read(key);
    }
}
