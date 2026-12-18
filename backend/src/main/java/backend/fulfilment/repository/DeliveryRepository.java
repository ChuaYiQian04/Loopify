package backend.fulfilment.repository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;

@Repository
@RequiredArgsConstructor
public class DeliveryRepository {
    private final JdbcTemplate db;

    public record Order(long buyer, long seller, String status, String method) {}
    public record Delivery(String status, String courier, String tracking) {}

    public Order lockOrder(long id) {
        return db.query("""
                SELECT buyer_id,seller_id,order_status,delivery_method FROM orders WHERE id=? FOR UPDATE
                """, (rs,n) -> new Order(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getString(4)),
                id).stream().findFirst().orElse(null);
    }

    public Delivery lockDelivery(long id) {
        return db.query("""
                SELECT delivery_status,courier_name,tracking_number FROM deliveries WHERE order_id=? FOR UPDATE
                """, (rs,n) -> new Delivery(rs.getString(1), rs.getString(2), rs.getString(3)),
                id).stream().findFirst().orElse(null);
    }

    public LocalDateTime now() {
        return db.queryForObject("SELECT UTC_TIMESTAMP(6)", LocalDateTime.class);
    }

    public void ship(long id, String courier, String tracking, LocalDateTime now) {
        db.update("""
                UPDATE deliveries SET delivery_status='SHIPPED',courier_name=?,tracking_number=?,
                    shipped_at=?,updated_at=?,version=version+1 WHERE order_id=?
                """, courier, tracking, now, now, id);
    }

    public void ready(long id, LocalDateTime now) {
        db.update("""
                UPDATE deliveries SET delivery_status='READY_FOR_PICKUP',ready_at=?,updated_at=?,
                    version=version+1 WHERE order_id=?
                """, now, now, id);
    }

    public void confirm(long id, String status, LocalDateTime now) {
        db.update("""
                UPDATE deliveries SET delivery_status=?,delivered_at=?,confirmed_at=?,updated_at=?,
                    version=version+1 WHERE order_id=?
                """, status, now, now, now, id);
    }
}
