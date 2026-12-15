package backend.offer.repository;

import backend.chat.repository.ChatRepository.Participants;
import backend.offer.dto.response.OfferResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.Statement;
import java.time.*;
import java.util.*;

@Repository
@RequiredArgsConstructor
public class OfferRepository {
    private final JdbcTemplate db;

    public OfferResponse current(Participants pair, boolean lock) {
        return db.query("""
                SELECT * FROM offers WHERE listing_id=? AND buyer_id=?
                  AND offer_status IN ('PENDING','COUNTERED','ACCEPTED')
                ORDER BY id DESC LIMIT 1
                """ + (lock ? " FOR UPDATE" : ""), (rs,n) -> new OfferResponse(
                rs.getLong("id"),rs.getBigDecimal("current_amount"),rs.getLong("proposed_by_id"),
                rs.getString("offer_status"),rs.getObject("expires_at",LocalDateTime.class).toInstant(ZoneOffset.UTC),
                rs.getLong("version")), pair.listing(),pair.buyer()).stream().findFirst().orElse(null);
    }

    public LocalDateTime now() {
        return db.queryForObject("SELECT UTC_TIMESTAMP(6)", LocalDateTime.class);
    }

    public List<Long> due() {
        return db.queryForList("""
                SELECT c.id FROM offers o JOIN conversations c ON c.listing_id=o.listing_id AND c.buyer_id=o.buyer_id
                WHERE o.offer_status IN ('PENDING','COUNTERED','ACCEPTED') AND o.expires_at<=UTC_TIMESTAMP(6)
                ORDER BY o.expires_at LIMIT 100
                """, Long.class);
    }

    public long propose(Participants pair, BigDecimal amount, LocalDateTime at) {
        var keys = new GeneratedKeyHolder();
        db.update(connection -> {
            var statement = connection.prepareStatement("""
                    INSERT INTO offers(listing_id,buyer_id,current_amount,proposed_by_id,expires_at,created_at,updated_at)
                    VALUES (?,?,?,?,?,?,?)
                    """, Statement.RETURN_GENERATED_KEYS);
            statement.setLong(1,pair.listing());
            statement.setLong(2,pair.buyer());
            statement.setBigDecimal(3,amount);
            statement.setLong(4,pair.buyer());
            statement.setObject(5,at.plusHours(24));
            statement.setObject(6,at);
            statement.setObject(7,at);
            return statement;
        },keys);
        return Objects.requireNonNull(keys.getKey()).longValue();
    }

    public void change(long id, String status, BigDecimal amount, long proposer, LocalDateTime at) {
        db.update("""
                UPDATE offers SET offer_status=?, current_amount=?, proposed_by_id=?, updated_at=?, version=version+1,
                    accepted_at=IF(?='ACCEPTED',?,accepted_at),
                    expires_at=IF(? IN ('ACCEPTED','COUNTERED'),?,expires_at)
                WHERE id=?
                """,status,amount,proposer,at,status,at,status,at.plusHours(24),id);
    }

    public void record(long offer, Long actor, long sequence, String event, BigDecimal amount,
                       String note, LocalDateTime at) {
        db.update("""
                INSERT INTO offer_history(offer_id,actor_id,sequence_no,event_type,amount,note,created_at)
                VALUES (?,?,?,?,?,?,?)
                """,offer,actor,sequence,event,amount,note,at);
    }
}
