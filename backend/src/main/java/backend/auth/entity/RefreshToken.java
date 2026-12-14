package backend.auth.entity;

import lombok.Getter;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "refresh_tokens")
public class RefreshToken {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Getter private Long userId;
    @Column(length = 32)
    @org.hibernate.annotations.JdbcTypeCode(java.sql.Types.BINARY)
    private byte[] tokenHash;
    @Getter private UUID familyId;
    @Getter private LocalDateTime expiresAt;
    private LocalDateTime revokedAt;

    protected RefreshToken() {}

    public RefreshToken(Long userId, byte[] hash, UUID familyId, LocalDateTime expiresAt) {
        this.userId = userId;
        this.tokenHash = hash;
        this.familyId = familyId;
        this.expiresAt = expiresAt;
    }

    public boolean usableAt(LocalDateTime now) {
        return revokedAt == null && expiresAt.isAfter(now);
    }

    public void revoke(LocalDateTime now) {
        if (revokedAt == null) revokedAt = now;
    }
}
