package backend.purchase.repository;

import backend.notification.service.NotificationWriter;
import backend.notification.service.NotificationWriter.OrderEvent;
import backend.purchase.dto.request.CheckoutRequest.Delivery;
import backend.purchase.dto.response.*;
import backend.user.dto.response.AddressResponse;
import backend.marketplace.repository.MarketplaceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.*;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.Statement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.*;
import java.util.*;

@Repository
@RequiredArgsConstructor
public class OrderRepository {
    private final NotificationWriter notifications;
    private final JdbcTemplate db;

    public byte[] fingerprint(long buyer, UUID key) {
        return db.queryForList("SELECT checkout_fingerprint FROM orders WHERE buyer_id=? AND checkout_key=UUID_TO_BIN(?) LIMIT 1",
                byte[].class, buyer, key.toString()).stream().findFirst().orElse(null);
    }

    public AddressResponse address(long buyer, long id) {
        return db.query("SELECT * FROM addresses WHERE user_id=? AND id=? FOR SHARE",
                new DataClassRowMapper<>(AddressResponse.class), buyer, id).stream().findFirst().orElse(null);
    }

    public long create(long buyer, UUID key, byte[] hash, Delivery delivery, AddressResponse address,
                       BigDecimal subtotal, BigDecimal shipping, LocalDateTime now) {
        var keys = new GeneratedKeyHolder();
        db.update(connection -> {
            var sql = connection.prepareStatement("""
                    INSERT INTO orders(checkout_key,checkout_fingerprint,buyer_id,seller_id,buyer_name_snapshot,
                        seller_name_snapshot,subtotal,shipping_fee,total_amount,delivery_method,
                        recipient_name,recipient_phone,address_line1,address_line2,city,state_region,postal_code,
                        country_code,pickup_location,payment_due_at,created_at,updated_at)
                    SELECT UUID_TO_BIN(?),?,b.id,s.id,b.display_name,s.display_name,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?
                    FROM users b CROSS JOIN users s WHERE b.id=? AND s.id=?
                    """, Statement.RETURN_GENERATED_KEYS);
            sql.setString(1, key.toString());
            sql.setBytes(2, hash);
            sql.setBigDecimal(3, subtotal);
            sql.setBigDecimal(4, shipping);
            sql.setBigDecimal(5, subtotal.add(shipping));
            sql.setString(6, delivery.method().name());
            sql.setString(7, address == null ? null : address.recipientName());
            sql.setString(8, address == null ? null : address.phone());
            sql.setString(9, address == null ? null : address.line1());
            sql.setString(10, address == null ? null : address.line2());
            sql.setString(11, address == null ? null : address.city());
            sql.setString(12, address == null ? null : address.stateRegion());
            sql.setString(13, address == null ? null : address.postalCode());
            sql.setString(14, address == null ? null : address.countryCode());
            sql.setString(15, delivery.pickupLocation());
            sql.setObject(16, now.plusMinutes(15));
            sql.setObject(17, now);
            sql.setObject(18, now);
            sql.setLong(19, buyer);
            sql.setLong(20, delivery.sellerId());
            return sql;
        }, keys);
        long id = Objects.requireNonNull(keys.getKey()).longValue();
        db.update("INSERT INTO order_status_history(order_id,actor_id,sequence_no,to_status) VALUES (?,?,1,'PENDING_PAYMENT')",
                id, buyer);
        return id;
    }

    public void reserve(long order, CartItem item, LocalDateTime now) {
        db.update("""
                INSERT INTO order_items(order_id,listing_id,offer_id,title_snapshot,image_key_snapshot,condition_snapshot,unit_price)
                VALUES (?,?,?,?,?,?,?)
                """, order, item.listingId(), item.offerId(), item.title(), item.image(), item.itemCondition(), item.price());
        int changed = db.update("""
                UPDATE listings SET listing_status='RESERVED',reserved_order_id=?,reservation_expires_at=?,
                    version=version+1,updated_at=? WHERE id=? AND listing_status='ACTIVE'
                """, order, now.plusMinutes(15), now, item.listingId());
        if (changed != 1) throw new IllegalStateException("Listing lock lost");
    }

    public void transition(long id, String from, String to, Long actor, LocalDateTime at) {
        int changed = db.update("""
                UPDATE orders SET order_status=?,updated_at=?,version=version+1,
                    completed_at=IF(?='COMPLETED',?,completed_at),
                    paid_at=IF(?='PAID',?,paid_at),cancelled_at=IF(?='REFUND_PENDING',?,cancelled_at)
                WHERE id=? AND order_status=?
                """,to,at,to,at,to,at,to,at,id,from);
        if (changed != 1) throw new IllegalStateException("Unexpected order state");
        int sequence = db.queryForObject("SELECT COALESCE(MAX(sequence_no),0)+1 FROM order_status_history WHERE order_id=?",
                Integer.class,id);
        db.update("""
                INSERT INTO order_status_history(order_id,actor_id,sequence_no,from_status,to_status,created_at)
                VALUES (?,?,?,?,?,?)
                """,id,actor,sequence,from,to,at);
    }

    public List<OrderResponse> list(long buyer, UUID key) {
        return list(buyer,key,false);
    }

    public List<OrderResponse> sales(long seller) {
        return list(seller,null,true);
    }

    private Instant instant(ResultSet rs, String field) throws SQLException {
        var time = rs.getObject(field,LocalDateTime.class);
        return time == null ? null : time.toInstant(ZoneOffset.UTC);
    }

    private OrderResponse.Review review(ResultSet rs, String prefix) throws SQLException {
        if (!"VISIBLE".equals(rs.getString(prefix + "_visibility"))) return null;
        return new OrderResponse.Review(rs.getInt(prefix + "_rating"), rs.getString(prefix + "_comment"),
                instant(rs, prefix + "_created"));
    }

    private List<OrderResponse> list(long user, UUID key, boolean sales) {
        var items = new HashMap<Long,List<OrderResponse.Item>>();
        String filter = sales ? " WHERE o.seller_id=? AND o.paid_at IS NOT NULL" : " WHERE o.buyer_id=?" + (key == null ? "" : " AND o.checkout_key=UUID_TO_BIN(?)");
        Object[] args = key == null ? new Object[]{user} : new Object[]{user, key.toString()};
        db.query("SELECT i.* FROM order_items i JOIN orders o ON o.id=i.order_id" + filter + " ORDER BY i.id",
                (RowCallbackHandler) rs -> items.computeIfAbsent(rs.getLong("order_id"), id -> new ArrayList<>())
                        .add(new OrderResponse.Item(rs.getString("title_snapshot"),rs.getBigDecimal("unit_price"))), args);
        return db.query("""
                SELECT o.*,d.delivery_status,d.courier_name,d.tracking_number,d.shipped_at,d.ready_at,d.confirmed_at,
                    b.moderation_status AS buyer_visibility, b.rating AS buyer_rating,
                    b.comment AS buyer_comment, b.created_at AS buyer_created,
                    s.moderation_status AS seller_visibility, s.rating AS seller_rating,
                    s.comment AS seller_comment, s.created_at AS seller_created,
                    COALESCE(pickup_location,CONCAT_WS(', ',address_line1,address_line2,postal_code,city,state_region))
                    AS destination FROM orders o LEFT JOIN deliveries d ON d.order_id=o.id
                LEFT JOIN reviews b ON b.order_id=o.id AND b.reviewer_id=o.buyer_id
                LEFT JOIN reviews s ON s.order_id=o.id AND s.reviewer_id=o.seller_id
                """ + filter + " ORDER BY o.id DESC", (rs,n) -> {
            String status = rs.getString("order_status");
            boolean showAddress = !sales || "PAID".equals(status) || "FULFILLING".equals(status);
            return new OrderResponse(
                rs.getLong("id"), rs.getString("seller_name_snapshot"), rs.getString("order_status"),
                rs.getString("delivery_method"), showAddress ? rs.getString("destination") : null, rs.getBigDecimal("subtotal"),
                rs.getBigDecimal("shipping_fee"), rs.getBigDecimal("total_amount"),
                rs.getObject("payment_due_at",LocalDateTime.class).toInstant(ZoneOffset.UTC),
                items.get(rs.getLong("id")), rs.getString("buyer_name_snapshot"), instant(rs,"created_at"),
                instant(rs,"paid_at"), instant(rs,"completed_at"), showAddress ? rs.getString("recipient_name") : null,
                showAddress ? rs.getString("recipient_phone") : null,
                rs.getString("delivery_status") == null ? null : new OrderResponse.Delivery(
                    rs.getString("delivery_status"), rs.getString("courier_name"), rs.getString("tracking_number"),
                    instant(rs,"shipped_at"), instant(rs,"ready_at"), instant(rs,"confirmed_at")),
                rs.getString(sales ? "seller_visibility" : "buyer_visibility") != null,
                review(rs, sales ? "seller" : "buyer"), review(rs, sales ? "buyer" : "seller"));
        }, args);
    }

    public List<Long> overdue(Long buyer) {
        String sql = "SELECT id FROM orders WHERE order_status='PENDING_PAYMENT' AND payment_due_at<=UTC_TIMESTAMP(6)";
        return buyer == null ? db.queryForList(sql + " ORDER BY payment_due_at LIMIT 100", Long.class)
                : db.queryForList(sql + " AND buyer_id=?", Long.class, buyer);
    }

    public boolean release(long order, Long buyer) {
        var row = db.query("""
                SELECT buyer_id,payment_due_at<=UTC_TIMESTAMP(6) AS expired FROM orders
                WHERE id=? AND order_status='PENDING_PAYMENT' FOR UPDATE
                """, (rs,n) -> new Pending(rs.getLong(1), rs.getBoolean(2)), order).stream().findFirst().orElse(null);
        if (row == null || (buyer != null && row.buyer() != buyer) || (buyer == null && !row.expired())) return false;
        db.queryForList("SELECT id FROM listings WHERE reserved_order_id=? ORDER BY id FOR UPDATE", Long.class, order);
        db.update("""
                UPDATE payments SET payment_status='CANCELLED',processed_at=UTC_TIMESTAMP(6),
                    updated_at=UTC_TIMESTAMP(6),version=version+1 WHERE order_id=? AND payment_status='INITIATED'
                """, order);
        String status = row.expired() ? "EXPIRED" : "CANCELLED";
        db.update("""
                UPDATE orders SET order_status=?,cancelled_at=UTC_TIMESTAMP(6),updated_at=UTC_TIMESTAMP(6),
                    version=version+1 WHERE id=?
                """, status, order);
        db.update(MarketplaceRepository.TREE + """
                UPDATE listings l JOIN users u ON u.id=l.seller_id LEFT JOIN active a ON a.id=l.category_id
                SET l.listing_status=CASE WHEN l.deleted_at IS NOT NULL THEN 'REMOVED'
                    WHEN a.id IS NOT NULL AND l.moderation_status='VISIBLE' AND u.account_status='ACTIVE'
                        AND u.deleted_at IS NULL THEN 'ACTIVE' ELSE 'INACTIVE' END,
                    l.reserved_order_id=NULL,l.reservation_expires_at=NULL,l.version=l.version+1,l.updated_at=UTC_TIMESTAMP(6)
                WHERE l.reserved_order_id=? AND l.listing_status='RESERVED'
                """, order);
        db.update("""
                INSERT INTO order_status_history(order_id,actor_id,sequence_no,from_status,to_status)
                VALUES (?,?,2,'PENDING_PAYMENT',?)
                """, order, row.expired() ? null : buyer, status);
        notifications.order(row.buyer(), order, false, row.expired() ? OrderEvent.EXPIRED : OrderEvent.CANCELLED);
        return true;
    }

    private record Pending(long buyer, boolean expired) {}
}
