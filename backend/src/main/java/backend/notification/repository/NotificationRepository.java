package backend.notification.repository;

import backend.notification.dto.response.NotificationPage.Entry;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.*;
import java.util.List;

@Repository
@RequiredArgsConstructor
public class NotificationRepository {
    private final JdbcTemplate db;

    public void insert(long user, String type, String key, String title, String body, String destination, long target) {
        db.update("""
                INSERT INTO notifications(user_id,notification_type,dedupe_key,title,body,payload,created_at)
                VALUES (?,?,?,?,?,JSON_OBJECT('destination',?,'target',?),UTC_TIMESTAMP(6))
                ON DUPLICATE KEY UPDATE id=id
                """, user, type, key, title, body, destination, target);
    }

    public long unread(long user) {
        return db.queryForObject("SELECT COUNT(*) FROM notifications WHERE user_id=? AND read_at IS NULL",
                Long.class, user);
    }

    public List<Entry> list(long user, long before, int limit) {
        return db.query("""
                SELECT id, notification_type, title, body, read_at, created_at,
                    payload->>'$.destination' AS destination, payload->>'$.target' AS target_id
                FROM notifications WHERE user_id=? AND id<? ORDER BY id DESC LIMIT ?
                """, (rs,n) -> {
            var read = rs.getObject("read_at", LocalDateTime.class);
            return new Entry(rs.getLong("id"), rs.getString("notification_type"), rs.getString("title"),
                    rs.getString("body"), rs.getString("destination"), rs.getObject("target_id", Long.class),
                    read == null ? null : read.toInstant(ZoneOffset.UTC),
                    rs.getObject("created_at", LocalDateTime.class).toInstant(ZoneOffset.UTC));
        }, user, before, limit);
    }

    public boolean markRead(long user, long id) {
        return db.update("""
                UPDATE notifications SET read_at=COALESCE(read_at, UTC_TIMESTAMP(6)) WHERE user_id=? AND id=?
                """, user, id) > 0;
    }

    public int markAll(long user) {
        return db.update("UPDATE notifications SET read_at=UTC_TIMESTAMP(6) WHERE user_id=? AND read_at IS NULL", user);
    }
}
