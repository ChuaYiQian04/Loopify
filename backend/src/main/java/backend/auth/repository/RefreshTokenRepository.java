package backend.auth.repository;

import backend.auth.entity.RefreshToken;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {
    @Query("select t.userId from RefreshToken t where t.tokenHash = ?1")
    Optional<Long> owner(byte[] hash);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<RefreshToken> findByTokenHash(byte[] hash);

    boolean existsByUserIdAndFamilyIdAndRevokedAtIsNullAndExpiresAtAfter(
            Long userId, UUID familyId, LocalDateTime now);

    @Modifying
    @Query("update RefreshToken t set t.revokedAt = ?2 where t.familyId = ?1 and t.revokedAt is null")
    void revoke(UUID familyId, LocalDateTime now);
}
