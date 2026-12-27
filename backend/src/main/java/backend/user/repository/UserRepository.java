package backend.user.repository;

import backend.user.entity.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<User> findByGoogleSubject(String subject);

    @Query(value="SELECT password_hash FROM users WHERE id=?1 AND account_status='ACTIVE' AND deleted_at IS NULL FOR UPDATE", nativeQuery=true)
    Optional<String> lockPassword(Long id);

    boolean existsByGoogleSubject(String subject);

    boolean existsByAvatarUrlAndAccountStatusAndDeletedAtIsNull(String avatarUrl, backend.user.enums.AccountStatus status);

    @Query(value="SELECT id FROM users WHERE id=?1 AND account_status='ACTIVE' AND deleted_at IS NULL FOR UPDATE", nativeQuery=true)
    Optional<Long> lockActiveId(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = ?1")
    Optional<User> lockById(Long id);
}
