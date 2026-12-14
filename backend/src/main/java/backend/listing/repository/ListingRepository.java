package backend.listing.repository;

import backend.listing.dto.request.ListingRequest;
import backend.listing.dto.response.OwnedListingResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.Statement;
import java.util.*;

@Repository
public class ListingRepository {
    private final JdbcTemplate db;

    public ListingRepository(JdbcTemplate db) {
        this.db = db;
    }

    private static final String OWNED = " FROM listings WHERE seller_id=? AND deleted_at IS NULL AND listing_status<>'REMOVED'";

    public List<OwnedListingResponse> mine(long user, Long id) {
        Map<Long,List<String>> images = new HashMap<>();
        var args = id == null ? new Object[]{user} : new Object[]{user, id};
        var where = OWNED + (id == null ? "" : " AND id=?");
        var rows = db.query("SELECT *" + where + " ORDER BY updated_at DESC,id DESC" + (id == null ? "" : " FOR UPDATE"),
                (rs, n) -> new OwnedListingResponse(rs.getLong("id"), rs.getString("title"),
                        rs.getString("description"), rs.getLong("category_id"), rs.getString("item_condition"),
                        rs.getBigDecimal("price"), rs.getString("city"), rs.getString("state_region"),
                        rs.getBoolean("allows_courier"), rs.getBoolean("allows_pickup"), rs.getBigDecimal("courier_fee"),
                        rs.getString("listing_status"), rs.getLong("version"), "HIDDEN".equals(rs.getString("moderation_status")),
                        images.computeIfAbsent(rs.getLong("id"), k -> new ArrayList<>())), args);
        db.query("SELECT listing_id,storage_key FROM listing_images WHERE listing_id IN (SELECT id" + where
                + ") ORDER BY listing_id,position", rs -> {
            var keys = images.get(rs.getLong(1));
            if (keys != null) keys.add(rs.getString(2));
        }, args);
        return rows;
    }

    public boolean ownsPhoto(long user, String key) {
        return db.queryForObject("SELECT EXISTS(SELECT 1 FROM listing_images WHERE storage_key=? AND listing_id IN (SELECT id"
                + OWNED + "))", Boolean.class, key, user);
    }

    public boolean activeCategory(long id) {
        return !db.queryForList("""
                SELECT c.id FROM categories c LEFT JOIN categories p ON p.id=c.parent_id
                WHERE c.id=? AND c.is_active AND (c.parent_id IS NULL OR (p.is_active AND p.parent_id IS NULL)) FOR SHARE
                """, Long.class, id).isEmpty();
    }

    public long store(long user, Long id, ListingRequest input) {
        String fields = """
                title=?,description=?,category_id=?,item_condition=?,price=?,city=?,state_region=?,
                allows_courier=?,allows_pickup=?,courier_fee=?,listing_status=?,updated_at=UTC_TIMESTAMP(6)
                """;
        var values = new ArrayList<Object>(List.of(input.title().strip(), input.description().strip(),
                input.categoryId(), input.condition(), input.price(), input.city().strip(), input.stateRegion().strip(),
                input.courier(), input.pickup(), input.courier() ? input.courierFee() : BigDecimal.ZERO, input.status()));
        values.add(user);
        if (id != null) {
            values.add(id);
            db.update("UPDATE listings SET " + fields + ", version=version+1 WHERE seller_id=? AND id=?", values.toArray());
            return id;
        }
        var keys = new GeneratedKeyHolder();
        db.update(connection -> {
            var statement = connection.prepareStatement("INSERT INTO listings SET " + fields + ",seller_id=?",
                    Statement.RETURN_GENERATED_KEYS);
            for (int i=0; i<values.size(); i++) statement.setObject(i+1, values.get(i));
            return statement;
        }, keys);
        return Objects.requireNonNull(keys.getKey()).longValue();
    }

    public void replaceImages(long id, List<String> keys) {
        db.update("DELETE FROM listing_images WHERE listing_id=?", id);
        for (int i=0; i<keys.size(); i++) {
            db.update("INSERT INTO listing_images(listing_id,storage_key,position) VALUES (?,?,?)", id, keys.get(i), i);
        }
    }

    public void remove(long user, long id) {
        db.update("""
                UPDATE listings SET listing_status='REMOVED', deleted_at=UTC_TIMESTAMP(6),
                updated_at=UTC_TIMESTAMP(6), version=version+1 WHERE seller_id=? AND id=?
                """, user, id);
    }
}
