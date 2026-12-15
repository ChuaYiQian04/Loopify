package backend.purchase.repository;

import backend.marketplace.repository.MarketplaceRepository;
import backend.purchase.dto.response.CartItem;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.DataClassRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
@RequiredArgsConstructor
public class CartRepository {
    private final JdbcTemplate db;

    public void add(long buyer, long listing) {
        db.update("INSERT INTO carts(user_id) VALUES (?) ON DUPLICATE KEY UPDATE user_id=?", buyer, buyer);
        int added = db.update("""
                INSERT IGNORE INTO cart_items(cart_id, listing_id) SELECT id, ? FROM carts WHERE user_id=?
                """, listing, buyer);
        if (added > 0) touch(buyer);
    }

    public void remove(long buyer, long listing) {
        int removed = db.update("""
                DELETE i FROM cart_items i JOIN carts c ON c.id=i.cart_id WHERE c.user_id=? AND i.listing_id=?
                """, buyer, listing);
        if (removed > 0) touch(buyer);
    }

    private void touch(long buyer) {
        db.update("UPDATE carts SET version=version+1,updated_at=UTC_TIMESTAMP(6) WHERE user_id=?", buyer);
    }

    public List<CartItem> list(long buyer, LocalDateTime now) {
        return db.query(MarketplaceRepository.TREE + """
                SELECT l.id listing_id,l.seller_id,u.display_name seller,l.title,l.version,l.item_condition,
                    (SELECT storage_key FROM listing_images WHERE listing_id=l.id ORDER BY position LIMIT 1) image,
                    COALESCE(o.current_amount,l.price) price,o.id offer_id,
                    l.allows_courier courier,l.allows_pickup pickup,l.courier_fee,
                    (l.listing_status='ACTIVE' AND l.moderation_status='VISIBLE' AND l.deleted_at IS NULL
                     AND a.id IS NOT NULL AND u.account_status='ACTIVE' AND u.deleted_at IS NULL
                     AND l.seller_id<>c.user_id AND NOT EXISTS (
                        SELECT 1 FROM user_blocks WHERE (blocker_id=c.user_id AND blocked_id=u.id)
                          OR (blocker_id=u.id AND blocked_id=c.user_id))) available
                FROM carts c JOIN cart_items i ON i.cart_id=c.id JOIN listings l ON l.id=i.listing_id
                JOIN users u ON u.id=l.seller_id LEFT JOIN active a ON a.id=l.category_id
                LEFT JOIN offers o ON o.listing_id=l.id AND o.buyer_id=c.user_id
                    AND o.offer_status='ACCEPTED' AND o.expires_at>?
                WHERE c.user_id=? ORDER BY l.seller_id,i.id
                """, new DataClassRowMapper<>(CartItem.class), now, buyer);
    }

    public void lockCategoryPath(long listing) {
        Long category = db.queryForObject("SELECT category_id FROM listings WHERE id=?", Long.class, listing);
        while (category != null) {
            category = db.queryForObject("SELECT parent_id FROM categories WHERE id=? FOR SHARE", Long.class, category);
        }
    }
}
