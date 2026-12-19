package backend.admin.repository;

import backend.admin.dto.response.AdminOverview;
import backend.admin.dto.response.AdminPage;
import backend.admin.dto.response.AdminPage.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.*;
import java.util.*;

@Repository
@RequiredArgsConstructor
public class AdminRepository {
    private static final int SIZE = 20;
    private static final String ADMIN = """
            EXISTS(SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id
                    WHERE ur.user_id=u.id AND r.code='ADMIN')
            """;
    private final JdbcTemplate db;

    public AdminOverview overview(int days, long visible) {
        var today = LocalDate.now(ZoneId.of("Asia/Kuala_Lumpur"));
        var first = today.minusDays(days - 1);
        var series = db.query("""
                WITH RECURSIVE dates AS (
                    SELECT CAST(? AS DATE) AS day_start
                    UNION ALL SELECT day_start + INTERVAL 1 DAY FROM dates WHERE day_start < ?
                )
                SELECT d.day_start, COUNT(o.id) AS orders,
                    COALESCE(SUM(CASE WHEN o.order_status IN ('PAID','FULFILLING','COMPLETED')
                                       THEN o.total_amount ELSE 0 END),0) AS paid
                FROM dates d LEFT JOIN orders o
                  ON o.created_at >= d.day_start - INTERVAL 8 HOUR AND o.created_at < d.day_start + INTERVAL 16 HOUR
                GROUP BY d.day_start ORDER BY d.day_start
                """, (rs,n) -> new AdminOverview.Day(rs.getObject(1,LocalDate.class),rs.getLong(2),
                rs.getBigDecimal(3)), first,today);
        return db.queryForObject("""
                SELECT (SELECT COUNT(*) FROM users WHERE account_status='ACTIVE'),
                       (SELECT COUNT(*) FROM users WHERE account_status='SUSPENDED'),
                       ?,
                       (SELECT COUNT(*) FROM listings WHERE moderation_status='HIDDEN' AND deleted_at IS NULL),
                       (SELECT COUNT(*) FROM reports WHERE report_status IN ('OPEN','IN_REVIEW')),
                       (SELECT COUNT(*) FROM orders WHERE order_status='REFUND_PENDING')
                """, (rs,n) -> new AdminOverview(rs.getLong(1),rs.getLong(2),rs.getLong(3),rs.getLong(4),
                rs.getLong(5),rs.getLong(6),series),visible);
    }

    private Instant time(ResultSet rs, String key) throws SQLException {
        return rs.getObject(key,LocalDateTime.class).toInstant(ZoneOffset.UTC);
    }

    // SQL fragments are fixed by each method. Search, filter and offset are bound separately.
    private <T> AdminPage<T> page(String query, String search, String status, int page, RowMapper<T> mapper) {
        var items = db.query(query + " ORDER BY 1 DESC LIMIT ? OFFSET ?", mapper,
                search, status, status, SIZE+1, (long)page*SIZE);
        return new AdminPage<>(items.subList(0,Math.min(SIZE,items.size())),items.size()>SIZE);
    }

    public AdminPage<Member> members(String search, String status, int page) {
        return page("SELECT u.id,u.display_name,u.account_status,u.version,u.created_at," + ADMIN + """
                AS administrator FROM users u
                WHERE LOCATE(?,CONCAT_WS(' ',u.id,u.display_name))>0 AND (?='' OR u.account_status=?)
                """, search,status,page, (rs,n) -> new Member(rs.getLong("id"),rs.getString("display_name"),
                rs.getString("account_status"),rs.getBoolean("administrator"),rs.getLong("version"),time(rs,"created_at")));
    }

    public AdminPage<Listing> listings(long actor, String search, String status, int page) {
        return page("""
                SELECT l.id,l.title,l.description,l.seller_id,u.display_name,l.price,l.listing_status,l.moderation_status,l.version,
                    (SELECT storage_key FROM listing_images WHERE listing_id=l.id ORDER BY position LIMIT 1) AS image
                FROM listings l JOIN users u ON u.id=l.seller_id
                WHERE l.deleted_at IS NULL AND l.listing_status NOT IN ('DRAFT','REMOVED')
                  AND LOCATE(?,CONCAT_WS(' ',l.id,l.title,u.display_name))>0 AND (?='' OR l.moderation_status=?)
                """, search,status,page, (rs,n) -> new Listing(rs.getLong("id"),rs.getString("title"),
                rs.getString("display_name"),rs.getString("description"),rs.getString("image"),
                rs.getString("listing_status"),rs.getString("moderation_status"),rs.getBigDecimal("price"),
                rs.getLong("version"),rs.getLong("seller_id")==actor));
    }

    public AdminPage<Order> orders(String search, String status, int page) {
        return page("""
                SELECT id,buyer_name_snapshot,seller_name_snapshot,order_status,total_amount,created_at FROM orders
                WHERE LOCATE(?,CONCAT_WS(' ',id,buyer_name_snapshot,seller_name_snapshot))>0 AND (?='' OR order_status=?)
                """, search,status,page, (rs,n) -> new Order(rs.getLong("id"),rs.getString("buyer_name_snapshot"),
                rs.getString("seller_name_snapshot"),rs.getString("order_status"),rs.getBigDecimal("total_amount"),
                time(rs,"created_at")));
    }

    public AdminPage<Payment> payments(String search, String status, int page) {
        return page("""
                SELECT id,order_id,payment_reference,payment_method,amount,payment_status,refund_status,created_at
                FROM payments WHERE LOCATE(?,CONCAT_WS(' ',order_id,payment_reference,payment_method))>0
                AND (?='' OR IF(refund_status='NONE',payment_status,CONCAT('REFUND_',refund_status))=?)
                """, search,status,page, (rs,n) -> new Payment(rs.getLong("id"),rs.getLong("order_id"),
                rs.getString("payment_reference"),rs.getString("payment_method"),rs.getBigDecimal("amount"),
                rs.getString("payment_status"),rs.getString("refund_status"),time(rs,"created_at")));
    }

    public AdminPage<Activity> activity(String search, String status, int page) {
        return page("""
                SELECT a.id,a.actor_id,u.display_name,a.action_code,a.resource_type,a.resource_id,
                       a.details->>'$.reason' AS reason,a.created_at
                FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id
                WHERE LOCATE(?,CONCAT_WS(' ',a.actor_id,u.display_name,a.action_code,a.resource_id))>0
                  AND (?='' OR a.resource_type=?)
                """, search,status,page, (rs,n) -> new Activity(rs.getLong("id"),rs.getObject("actor_id",Long.class),
                rs.getString("display_name"),rs.getString("action_code"),rs.getString("resource_type"),
                rs.getObject("resource_id",Long.class),rs.getString("reason"),time(rs,"created_at")));
    }

    public boolean account(long id, long version, String from, String to) {
        int changed = db.update("""
                UPDATE users u SET account_status=?,version=version+1,updated_at=UTC_TIMESTAMP(6)
                WHERE id=? AND version=? AND account_status=? AND deleted_at IS NULL AND NOT
                """ + ADMIN, to,id,version,from);
        if (changed == 0) return false;
        if ("SUSPENDED".equals(to))
            db.update("UPDATE refresh_tokens SET revoked_at=UTC_TIMESTAMP(6) WHERE user_id=? AND revoked_at IS NULL",id);
        return true;
    }

    public Long listing(long id, long version, String from, String to) {
        int changed = db.update("""
                UPDATE listings SET moderation_status=?,version=version+1,updated_at=UTC_TIMESTAMP(6)
                WHERE id=? AND version=? AND moderation_status=? AND deleted_at IS NULL
                    AND listing_status NOT IN ('DRAFT','REMOVED')
                """, to,id,version,from);
        if (changed == 0) return null;
        return db.queryForObject("SELECT seller_id FROM listings WHERE id=?",Long.class,id);
    }
}
