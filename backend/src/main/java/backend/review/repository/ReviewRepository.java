package backend.review.repository;

import backend.review.dto.response.RatingResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.time.ZoneOffset;

@Repository
@RequiredArgsConstructor
public class ReviewRepository {
    private final JdbcTemplate db;

    public void create(long order, long reviewer, long reviewee, int rating, String comment) {
        db.update("""
                INSERT INTO reviews(order_id, reviewer_id, reviewee_id, rating, comment, created_at)
                VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(6))
                """, order, reviewer, reviewee, rating, comment);
    }

    public RatingResponse ratings(long user) {
        var entries = db.query("""
                SELECT CASE WHEN u.deleted_at IS NULL AND u.account_status='ACTIVE'
                            THEN u.display_name ELSE 'Loopify member' END AS reviewer,
                       r.rating, r.comment, r.created_at
                FROM reviews r JOIN users u ON u.id=r.reviewer_id
                WHERE r.reviewee_id=? AND r.moderation_status='VISIBLE'
                ORDER BY r.created_at DESC, r.id DESC LIMIT 10
                """, (rs, n) -> new RatingResponse.Entry(rs.getString("reviewer"), rs.getInt("rating"),
                rs.getString("comment"), rs.getObject("created_at", LocalDateTime.class).toInstant(ZoneOffset.UTC)), user);
        return db.queryForObject("""
                SELECT COUNT(*) AS total, ROUND(AVG(rating), 1) AS average FROM reviews
                WHERE reviewee_id=? AND moderation_status='VISIBLE'
                """, (rs, n) -> new RatingResponse(rs.getLong("total"), rs.getBigDecimal("average"), entries), user);
    }
}
