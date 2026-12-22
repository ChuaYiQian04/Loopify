package backend.auth.service;

import backend.common.exception.InvalidFieldException;
import backend.user.repository.UserRepository;
import jakarta.annotation.PreDestroy;
import jakarta.mail.MessagingException;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.net.URI;
import java.util.concurrent.*;

@Service
public class PasswordRecovery {
    private final JdbcTemplate db;
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final TokenService tokens;
    private final TransactionTemplate transaction;
    private final JavaMailSender mail;
    private final PasswordResetEmail resetEmail;
    private final String from;
    private final String origin;
    private final ExecutorService queue = new ThreadPoolExecutor(2, 2, 0, TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(100), Thread.ofPlatform().daemon().name("reset-mail-", 0).factory());

    public PasswordRecovery(JdbcTemplate db, UserRepository users, PasswordEncoder encoder,
                            TokenService tokens, TransactionTemplate transaction, ObjectProvider<JavaMailSender> mail,
                            PasswordResetEmail resetEmail,
                            @Value("${app.recovery.from}") String from, @Value("${app.recovery.web-origin}") URI origin,
                            @Value("${spring.mail.username}") String username, @Value("${spring.mail.password}") String password) {
        this.db = db;
        this.users = users;
        this.encoder = encoder;
        this.tokens = tokens;
        this.transaction = transaction;
        this.resetEmail = resetEmail;
        this.mail = username.isBlank() || password.isBlank() ? null : mail.getIfAvailable();
        this.from = from;
        if (origin.getHost() == null || origin.getUserInfo() != null || origin.getQuery() != null
                || origin.getFragment() != null || !origin.getPath().matches("/?")
                || !("https".equals(origin.getScheme()) || ("http".equals(origin.getScheme())
                && ("localhost".equals(origin.getHost()) || "127.0.0.1".equals(origin.getHost()))))) {
            throw new IllegalArgumentException("Use an HTTPS web origin or local development URL.");
        }
        this.origin = origin.resolve("/").toString();
    }

    @PreDestroy
    void stop() {
        queue.shutdownNow();
    }

    public void request(String email) {
        if (mail == null || from.isBlank()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        String normalized = AuthService.normalize(email);
        // Queue the lookup too, so the response does not depend on account existence or SMTP latency.
        try {
            queue.execute(() -> deliver(normalized));
        } catch (RejectedExecutionException ex) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS);
        }
    }

    private void deliver(String email) {
        String token = tokens.newSecret();
        try {
            String recipient = transaction.execute(status -> reserve(email, TokenService.digest(token)));
            if (recipient == null) return;
            var message = mail.createMimeMessage();
            resetEmail.compose(message, from, recipient, origin + "reset-password#token=" + token);
            mail.send(message);
        } catch (MessagingException | IOException | RuntimeException ex) {
            // SMTP exceptions can contain addresses or message content.
            org.slf4j.LoggerFactory.getLogger(getClass()).warn("Reset delivery failed ({})", ex.getClass().getSimpleName());
        }
    }

    private String reserve(String email, byte[] digest) {
        var account = users.findByEmail(email).orElse(null);
        if (account == null || account.getGoogleSubject() != null || users.lockActiveId(account.getId()).isEmpty()) return null;
        Long id = account.getId();
        if (Boolean.TRUE.equals(db.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM password_resets WHERE user_id=?
                    AND requested_at > UTC_TIMESTAMP(6) - INTERVAL 1 MINUTE)
                """, Boolean.class, id))) return null;
        db.update("DELETE FROM password_resets WHERE user_id=?", id);
        db.update("""
                INSERT INTO password_resets(user_id, token_hash, requested_at, expires_at)
                VALUES (?, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6) + INTERVAL 15 MINUTE)
                """, id, digest);
        return account.getEmail();
    }

    @Transactional
    public void reset(String token, String password) {
        AuthService.checkPasswordLength(password);
        byte[] hash = TokenService.digest(token);
        var invalid = new InvalidFieldException("token", "This link is invalid or has expired.");
        Long id = db.queryForList("SELECT user_id FROM password_resets WHERE token_hash=?", Long.class, hash)
                .stream().findFirst().orElseThrow(() -> invalid);
        var user = users.lockById(id).orElseThrow(() -> invalid);
        if (!user.active() || user.getGoogleSubject() != null || db.update("""
                DELETE FROM password_resets WHERE user_id=? AND token_hash=? AND expires_at>UTC_TIMESTAMP(6)
                """, id, hash) != 1) throw invalid;
        user.replacePassword(encoder.encode(password));
        db.update("UPDATE refresh_tokens SET revoked_at=UTC_TIMESTAMP(6) WHERE user_id=? AND revoked_at IS NULL", id);
    }
}
