package backend.auth.service;

import backend.auth.dto.request.LoginRequest;
import backend.auth.dto.request.RegisterRequest;
import backend.auth.dto.response.ProfileResponse;
import backend.auth.dto.response.TokenResponse;
import backend.common.exception.DuplicateEmailException;
import backend.common.exception.InvalidFieldException;
import backend.common.exception.UnauthorizedException;
import backend.user.entity.Role;
import backend.user.entity.User;
import backend.user.entity.UserRole;
import backend.user.repository.RoleRepository;
import backend.user.repository.UserRepository;
import backend.user.repository.UserRoleRepository;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final UserRoleRepository userRoleRepository;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private String dummyHash;

    @PostConstruct
    void initialize() {
        // Perform a BCrypt comparison even when the email is unknown.
        dummyHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    @Transactional
    public ProfileResponse register(RegisterRequest input) {
        String email = normalize(input.email());
        checkPasswordLength(input.password());
        if (userRepository.findByEmail(email).isPresent()) throw new DuplicateEmailException();

        Role role = roleRepository.findByCode("USER").orElseThrow();
        User user = userRepository.saveAndFlush(new User(
                email, passwordEncoder.encode(input.password()), input.displayName().strip()));
        userRoleRepository.save(new UserRole(user, role));
        return profile(user, List.of(role.getCode()));
    }

    @Transactional(readOnly = true)
    public ProfileResponse getCurrentUser(Long userId) {
        User user = userRepository.findById(userId).filter(User::active).orElseThrow(UnauthorizedException::new);
        return profile(user, userRoleRepository.codes(userId));
    }

    @Transactional
    public TokenResponse login(LoginRequest input) {
        checkPasswordLength(input.password());
        User user = userRepository.findByEmail(normalize(input.email())).orElse(null);
        String hash = user == null ? dummyHash : user.getPasswordHash();
        if (!passwordEncoder.matches(input.password(), hash) || user == null || !user.active()) {
            throw new UnauthorizedException();
        }
        return tokenService.startSession(user.getId());
    }

    // Reject the request after the rotation transaction has committed any replay revocation.
    public TokenResponse refresh(String value) {
        return tokenService.refresh(value).orElseThrow(UnauthorizedException::new);
    }

    public void logout(String value) {
        tokenService.logout(value);
    }

    private ProfileResponse profile(User user, List<String> roles) {
        return new ProfileResponse(user.getId(), user.getEmail(), user.getDisplayName(), roles);
    }

    private static String normalize(String email) {
        String normalized = email.toLowerCase(Locale.ROOT);
        if (normalized.length() > 254) throw new InvalidFieldException("email", "Email is too long.");
        return normalized;
    }

    private static void checkPasswordLength(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new InvalidFieldException("password", "Use at most 72 UTF-8 bytes.");
        }
    }
}
