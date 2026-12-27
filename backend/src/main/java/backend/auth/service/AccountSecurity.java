package backend.auth.service;

import backend.auth.dto.request.ChangePasswordRequest;
import backend.common.exception.InvalidFieldException;
import backend.common.media.PhotoStorage;
import backend.user.entity.User;
import backend.user.repository.UserRepository;
import backend.user.repository.UserRoleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AccountSecurity {
    private final UserRepository users;
    private final UserRoleRepository roles;
    private final JdbcTemplate db;
    private final PasswordEncoder encoder;
    private final PhotoStorage photos;
    private final TokenService tokens;

    public boolean linked(long id) {
        return users.findById(id).orElseThrow().getGoogleSubject() != null;
    }

    public record LoginMethods(boolean hasPassword, boolean googleLinked) {}

    public LoginMethods methods(long id) {
        User user = users.findById(id).orElseThrow();
        return new LoginMethods(user.getPasswordHash() != null, user.getGoogleSubject() != null);
    }

    private User verify(long id, String password, GoogleIdentity.Identity identity) {
        User user = users.lockById(id).filter(User::active)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
        if (password != null) AuthService.checkPasswordLength(password);
        boolean valid = identity == null
                ? password != null && user.getPasswordHash() != null && encoder.matches(password, user.getPasswordHash())
                : password == null && identity.subject().equals(user.getGoogleSubject());
        if (!valid) throw new InvalidFieldException("password", "Check your current password or Google account.");
        return user;
    }

    private void revoke(long id) {
        db.update("DELETE FROM password_resets WHERE user_id=?", id);
        db.update("UPDATE refresh_tokens SET revoked_at=UTC_TIMESTAMP(6) WHERE user_id=? AND revoked_at IS NULL", id);
    }

    @Transactional
    public void setPassword(long id, String password, GoogleIdentity.Identity identity) {
        AuthService.checkPasswordLength(password);
        var user = verify(id, null, identity);
        if (user.getPasswordHash() != null)
            throw new InvalidFieldException("password", "Use Change password instead.");
        requireSameEmail(user, identity);
        user.replacePassword(encoder.encode(password));
        revoke(id);
    }

    private void requireSameEmail(User user, GoogleIdentity.Identity identity) {
        if (!user.getEmail().equalsIgnoreCase(identity.email()))
            throw new InvalidFieldException("credential", "Choose the Google account with your Loopify email.");
    }

    @Transactional
    public void connect(long id, String password, GoogleIdentity.Identity identity) {
        var user = verify(id, password, null);
        requireSameEmail(user, identity);
        if (user.getGoogleSubject() != null || users.existsByGoogleSubject(identity.subject()))
            throw new InvalidFieldException("credential", "This Google account is already connected.");
        user.updateGoogleSubject(identity.subject());
        revoke(id);
    }

    @Transactional
    public void disconnect(long id, String password) {
        var user = verify(id, password, null);
        if (user.getGoogleSubject() == null)
            throw new InvalidFieldException("credential", "No Google account is connected.");
        user.updateGoogleSubject(null);
        revoke(id);
    }

    @Transactional
    public void change(long id, ChangePasswordRequest input) {
        AuthService.checkPasswordLength(input.password());
        var user = verify(id, input.currentPassword(), null);
        if (input.currentPassword().equals(input.password()))
            throw new InvalidFieldException("password", "Choose a different password.");
        user.replacePassword(encoder.encode(input.password()));
        revoke(id);
    }

    @Transactional
    public void delete(long id, String password, GoogleIdentity.Identity identity) {
        User user = verify(id, password, identity);
        if (roles.codes(id).contains("ADMIN")) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (!db.queryForList("""
                SELECT id FROM orders WHERE (buyer_id=? OR seller_id=?)
                AND order_status IN ('PENDING_PAYMENT','PAID','FULFILLING','REFUND_PENDING') LIMIT 1 FOR UPDATE
                """, Long.class, id, id).isEmpty())
            throw new InvalidFieldException("orders", "Finish open orders and refunds before deleting your account.");
        if (user.getAvatarUrl() != null) photos.replace(List.of(user.getAvatarUrl()), List.of(), List.of());
        db.update("DELETE FROM addresses WHERE user_id=?", id);
        db.update("DELETE FROM favourites WHERE user_id=?", id);
        db.update("DELETE FROM carts WHERE user_id=?", id);
        db.update("""
                UPDATE listings SET listing_status='REMOVED',deleted_at=UTC_TIMESTAMP(6),version=version+1
                WHERE seller_id=? AND listing_status IN ('DRAFT','INACTIVE','ACTIVE')
                """, id);
        user.closeAccount(encoder.encode(tokens.newSecret()));
        revoke(id);
    }
}
