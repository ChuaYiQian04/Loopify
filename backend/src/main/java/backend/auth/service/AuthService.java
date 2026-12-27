package backend.auth.service;

import backend.auth.dto.request.LoginRequest;
import backend.auth.dto.request.RegisterRequest;
import backend.user.dto.response.ProfileResponse;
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
        return create(input, "USER");
    }

    @Transactional
    public void createAdmin(RegisterRequest input) {
        create(input, "ADMIN");
    }

    private ProfileResponse create(RegisterRequest input, String code) {
        String email = normalize(input.email());
        checkPasswordLength(input.password());
        if (userRepository.findByEmail(email).isPresent()) throw new DuplicateEmailException();

        Role role = roleRepository.findByCode(code).orElseThrow();
        User user = userRepository.saveAndFlush(new User(
                email, passwordEncoder.encode(input.password()), input.displayName().strip()));
        userRoleRepository.save(new UserRole(user, role));
        return ProfileResponse.from(user, List.of(role.getCode()));
    }

    @Transactional
    public TokenResponse login(LoginRequest input) {
        return tokenService.startSession(verifyPassword(input).getId(), false);
    }

    public record WebLogin(TokenResponse tokens, boolean admin) {}

    @Transactional
    public WebLogin loginWeb(LoginRequest input) {
        return webSession(verifyPassword(input).getId());
    }

    private WebLogin webSession(Long id) {
        boolean admin = userRoleRepository.codes(id).equals(List.of("ADMIN"));
        return new WebLogin(tokenService.startSession(id, admin), admin);
    }

    private User verifyPassword(LoginRequest input) {
        checkPasswordLength(input.password());
        User user = userRepository.findByEmail(normalize(input.email())).orElse(null);
        String hash = user == null || user.getPasswordHash() == null ? dummyHash : user.getPasswordHash();
        if (!passwordEncoder.matches(input.password(), hash) || user == null || !user.active()) {
            throw new UnauthorizedException();
        }
        // A reset may have completed while BCrypt was comparing the old password.
        if (userRepository.lockPassword(user.getId()).filter(hash::equals).isEmpty()) {
            throw new UnauthorizedException();
        }
        return user;
    }

    @Transactional
    public TokenResponse google(GoogleIdentity.Identity identity) {
        return tokenService.startSession(googleAccount(identity).getId(), false);
    }

    @Transactional
    public WebLogin googleWeb(GoogleIdentity.Identity identity) {
        return webSession(googleAccount(identity).getId());
    }

    private User googleAccount(GoogleIdentity.Identity identity) {
        return userRepository.findByGoogleSubject(identity.subject()).orElseGet(() -> {
            String email = normalize(identity.email());
            if (userRepository.findByEmail(email).isPresent()) throw new DuplicateEmailException();
            // Google-only accounts have no usable local credential.
            User created = userRepository.saveAndFlush(User.google(email, identity.name(), identity.subject()));
            userRoleRepository.save(new UserRole(created, roleRepository.findByCode("USER").orElseThrow()));
            return created;
        });
    }

    // Reject the request after the rotation transaction has committed any replay revocation.
    public TokenResponse refresh(String value) {
        return refreshWeb(value, false);
    }

    public TokenResponse refreshWeb(String value, boolean admin) {
        return tokenService.refresh(value, admin).orElseThrow(UnauthorizedException::new);
    }

    public void logout(String value) {
        logoutWeb(value, false);
    }

    public void logoutWeb(String value, boolean admin) {
        tokenService.logout(value, admin);
    }

    static String normalize(String email) {
        String normalized = email.toLowerCase(Locale.ROOT);
        if (normalized.length() > 254) throw new InvalidFieldException("email", "Email is too long.");
        return normalized;
    }

    static void checkPasswordLength(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new InvalidFieldException("password", "Use at most 72 UTF-8 bytes.");
        }
    }
}
