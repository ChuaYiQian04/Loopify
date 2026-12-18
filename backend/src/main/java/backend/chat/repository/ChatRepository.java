package backend.chat.repository;

import backend.moderation.dto.response.BlockedUser;
import backend.chat.dto.response.ActivityResponse;
import backend.chat.dto.response.ConversationResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.*;
import java.util.*;

@Repository
@RequiredArgsConstructor
public class ChatRepository {
    private final JdbcTemplate db;

    public record Participants(long id, long listing, long buyer, long seller) {
        public long other(long user) { return user == buyer ? seller : buyer; }
    }

    public Long seller(long listing) {
        return db.queryForList("SELECT seller_id FROM listings WHERE id=?", Long.class, listing)
                .stream().findFirst().orElse(null);
    }

    public Participants participants(long id) {
        return db.query("""
                SELECT c.id,c.listing_id,c.buyer_id,l.seller_id FROM conversations c
                JOIN listings l ON l.id=c.listing_id WHERE c.id=?
                """, (rs,n) -> new Participants(rs.getLong(1),rs.getLong(2),rs.getLong(3),rs.getLong(4)), id)
                .stream().findFirst().orElse(null);
    }

    public long open(long listing, long buyer) {
        db.update("""
                INSERT INTO conversations(listing_id,buyer_id) VALUES (?,?)
                ON DUPLICATE KEY UPDATE buyer_id=?
                """, listing, buyer, buyer);
        return db.queryForObject("SELECT id FROM conversations WHERE listing_id=? AND buyer_id=?",
                Long.class, listing, buyer);
    }

    public boolean lockUser(long id) {
        return Boolean.TRUE.equals(db.queryForObject("""
                SELECT account_status='ACTIVE' AND deleted_at IS NULL FROM users WHERE id=? FOR UPDATE
                """, Boolean.class, id));
    }

    public void lockListing(long id) {
        db.queryForObject("SELECT id FROM listings WHERE id=? FOR UPDATE", Long.class, id);
    }

    public boolean blocked(long a, long b) {
        return db.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM user_blocks WHERE (blocker_id=? AND blocked_id=?)
                    OR (blocker_id=? AND blocked_id=?))
                """, Boolean.class, a,b,b,a);
    }

    public List<BlockedUser> blockedUsers(long user) {
        return db.query("""
                SELECT u.id, u.display_name, b.created_at FROM user_blocks b JOIN users u ON u.id=b.blocked_id
                WHERE b.blocker_id=? ORDER BY b.id DESC
                """, (rs,n) -> new BlockedUser(rs.getLong("id"), rs.getString("display_name"),
                rs.getObject("created_at", LocalDateTime.class).toInstant(ZoneOffset.UTC)), user);
    }

    public boolean blockedBy(long user, long other) {
        return db.queryForObject("SELECT EXISTS(SELECT 1 FROM user_blocks WHERE blocker_id=? AND blocked_id=?)",
                Boolean.class, user, other);
    }

    public Long sharedConversation(long user, long other) {
        return db.queryForList("""
                SELECT c.id FROM conversations c JOIN listings l ON l.id=c.listing_id
                WHERE (c.buyer_id=? AND l.seller_id=?) OR (c.buyer_id=? AND l.seller_id=?) LIMIT 1
                """, Long.class, user, other, other, user).stream().findFirst().orElse(null);
    }

    public void block(long user, long other, boolean block) {
        if (block) db.update("""
                INSERT INTO user_blocks(blocker_id,blocked_id) VALUES (?,?) ON DUPLICATE KEY UPDATE blocked_id=?
                """,user,other,other);
        else db.update("DELETE FROM user_blocks WHERE blocker_id=? AND blocked_id=?",user,other);
    }

    // The timestamp orders both message and offer events. Call only under the listing lock.
    public LocalDateTime nextTime(long id) {
        db.update("""
                UPDATE conversations SET updated_at=GREATEST(UTC_TIMESTAMP(6), updated_at + INTERVAL 1 MICROSECOND)
                WHERE id=?
                """,id);
        return db.queryForObject("SELECT updated_at FROM conversations WHERE id=?",LocalDateTime.class,id);
    }

    public record Sent(long conversation, String body) {}

    public Sent previous(long sender, UUID key) {
        return db.query("SELECT conversation_id,body FROM messages WHERE sender_id=? AND client_message_key=UUID_TO_BIN(?)",
                (rs,n) -> new Sent(rs.getLong(1),rs.getString(2)), sender,key.toString()).stream().findFirst().orElse(null);
    }

    public void send(long id, long user, UUID key, String body, LocalDateTime at) {
        db.update("""
                INSERT INTO messages(conversation_id,sender_id,client_message_key,body,created_at)
                VALUES (?,?,UUID_TO_BIN(?),?,?)
                """, id,user,key.toString(),body,at);
    }

    public boolean read(Participants pair, long viewer, Instant through) {
        String field = viewer == pair.buyer ? "buyer_last_read_at" : "seller_last_read_at";
        var at = LocalDateTime.ofInstant(through, ZoneOffset.UTC);
        return db.update("UPDATE conversations SET " + field + "=LEAST(updated_at,?) WHERE id=? AND ("
                + field + " IS NULL OR " + field + " < LEAST(updated_at,?))", at,pair.id,at) > 0;
    }

    private static Instant instant(ResultSet rs, String key) throws SQLException {
        var time = rs.getObject(key, LocalDateTime.class);
        return time == null ? null : time.toInstant(ZoneOffset.UTC);
    }

    // Scope both parts of the activity feed to this account before counting or returning events.
    private static final String FEED = """
            WITH mine AS (
                SELECT c.*, l.seller_id, l.title, l.price,
                       l.listing_status='ACTIVE' AND l.moderation_status='VISIBLE' AND l.deleted_at IS NULL
                         AND cat.is_active AND (cat.parent_id IS NULL OR parent.is_active) AS visible,
                       IF(c.buyer_id=?, l.seller_id, c.buyer_id) AS other_id,
                       IF(c.buyer_id=?, c.buyer_last_read_at, c.seller_last_read_at) AS cutoff,
                       IF(c.buyer_id=?, c.seller_last_read_at, c.buyer_last_read_at) AS seen
                FROM conversations c JOIN listings l ON l.id=c.listing_id
                JOIN categories cat ON cat.id=l.category_id LEFT JOIN categories parent ON parent.id=cat.parent_id
                WHERE (c.buyer_id=? OR l.seller_id=?) AND (? IS NULL OR c.id=?)
            ), activity AS (
                SELECT m.conversation_id cid,m.id,m.sender_id actor,'MESSAGE' kind,m.body content,
                       NULL amount,NULL offer_id,NULL sequence_no,m.created_at stamp
                FROM mine c JOIN messages m ON m.conversation_id=c.id
                UNION ALL
                SELECT c.id,h.id,h.actor_id,h.event_type,h.note,h.amount,h.offer_id,h.sequence_no,h.created_at
                FROM mine c JOIN offers o ON o.listing_id=c.listing_id AND o.buyer_id=c.buyer_id
                JOIN offer_history h ON h.offer_id=o.id
            )
            """;

    public List<ConversationResponse> conversations(long user, Long id) {
        return db.query(FEED + """
                SELECT c.*,u.display_name,u.avatar_url,
                       c.visible AND u.account_status='ACTIVE' AND u.deleted_at IS NULL AS available,
                       EXISTS(SELECT 1 FROM user_blocks WHERE blocker_id=? AND blocked_id=u.id) AS mine_block,
                       EXISTS(SELECT 1 FROM user_blocks WHERE blocker_id=u.id AND blocked_id=?) AS other_block,
                       (SELECT COUNT(*) FROM activity a WHERE a.cid=c.id AND a.actor=c.other_id
                           AND (c.cutoff IS NULL OR a.stamp>c.cutoff)) AS unread,
                       (SELECT IF(a.kind='MESSAGE',LEFT(a.content,100),CONCAT('Offer ',LOWER(a.kind),' · RM ',a.amount))
                           FROM activity a WHERE a.cid=c.id ORDER BY a.stamp DESC LIMIT 1) AS preview
                FROM mine c JOIN users u ON u.id=c.other_id
                WHERE c.buyer_id=? OR EXISTS(SELECT 1 FROM activity a WHERE a.cid=c.id)
                ORDER BY c.updated_at DESC,c.id DESC
                """, (rs,n) -> new ConversationResponse(rs.getLong("id"),rs.getLong("listing_id"),
                rs.getString("title"),rs.getBigDecimal("price"),rs.getBoolean("available"),
                rs.getLong("buyer_id"),rs.getLong("seller_id"),rs.getString("display_name"),rs.getString("avatar_url"),
                rs.getBoolean("mine_block"),rs.getBoolean("other_block"),rs.getLong("unread"),rs.getString("preview"),
                instant(rs,"updated_at"),instant(rs,"seen")), user,user,user,user,user,id,id,user,user,user);
    }

    public List<ActivityResponse> history(long user, long id, Instant before, int limit) {
        LocalDateTime cursor = before == null ? null : LocalDateTime.ofInstant(before,ZoneOffset.UTC);
        return db.query(FEED + """
                SELECT * FROM activity WHERE (? IS NULL OR stamp<?) ORDER BY stamp DESC LIMIT ?
                """, (rs,n) -> new ActivityResponse(rs.getLong("id"),rs.getObject("actor", Long.class),
                rs.getString("kind"),rs.getString("content"),rs.getBigDecimal("amount"),
                rs.getObject("offer_id",Long.class),rs.getObject("sequence_no",Integer.class),instant(rs,"stamp")),
                user,user,user,user,user,id,id,cursor,cursor,limit);
    }
}
