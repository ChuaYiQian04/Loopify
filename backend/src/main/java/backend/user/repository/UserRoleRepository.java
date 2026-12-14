package backend.user.repository;

import backend.user.entity.UserRole;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;

public interface UserRoleRepository extends JpaRepository<UserRole, Long> {
    @Query("select ur.role.code from UserRole ur where ur.user.id = ?1 order by ur.role.code")
    List<String> codes(Long userId);
}
