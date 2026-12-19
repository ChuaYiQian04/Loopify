package backend.admin.repository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Repository
@RequiredArgsConstructor
public class AuditRepository {
    private final JdbcTemplate db;

    @Transactional(propagation = Propagation.MANDATORY)
    public void record(long actor, String action, String resource, long id, String reason) {
        db.update("""
                INSERT INTO audit_logs(actor_id,action_code,resource_type,resource_id,details,created_at)
                VALUES (?,?,?,?,IF(? IS NULL,NULL,JSON_OBJECT('reason',?)),UTC_TIMESTAMP(6))
                """, actor, action, resource, id, reason, reason);
    }
}
