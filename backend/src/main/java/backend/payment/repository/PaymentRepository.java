package backend.payment.repository;

import backend.payment.dto.response.PaymentResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.*;
import java.util.*;

@Repository
@RequiredArgsConstructor
public class PaymentRepository {
    private final JdbcTemplate db;

    public record Order(long id, String status, BigDecimal total, String currency, LocalDateTime due) {}

    public Order lock(long id, long buyer) {
        return db.query("""
                SELECT id,order_status,total_amount,currency,payment_due_at FROM orders
                WHERE id=? AND buyer_id=? FOR UPDATE
                """, (rs,n) -> new Order(rs.getLong(1),rs.getString(2),rs.getBigDecimal(3),
                rs.getString(4),rs.getObject(5,LocalDateTime.class)), id,buyer).stream().findFirst().orElse(null);
    }

    public LocalDateTime now() {
        return db.queryForObject("SELECT UTC_TIMESTAMP(6)", LocalDateTime.class);
    }

    private Instant instant(ResultSet rs, String column) throws SQLException {
        var value = rs.getObject(column,LocalDateTime.class);
        return value == null ? null : value.toInstant(ZoneOffset.UTC);
    }

    private PaymentResponse read(ResultSet rs, int index) throws SQLException {
        return new PaymentResponse(rs.getString("payment_reference"),rs.getInt("attempt_no"),
                rs.getString("payment_method"),rs.getBigDecimal("amount"),rs.getString("currency"),
                rs.getString("payment_status"),rs.getString("refund_status"),instant(rs,"created_at"),
                instant(rs,"processed_at"),instant(rs,"refunded_at"));
    }

    public List<PaymentResponse> history(long order) {
        return db.query("SELECT * FROM payments WHERE order_id=? ORDER BY attempt_no DESC", this::read, order);
    }

    public PaymentResponse byKey(long order, UUID key) {
        return db.query("SELECT * FROM payments WHERE order_id=? AND request_key=UUID_TO_BIN(?)",
                this::read, order,key.toString()).stream().findFirst().orElse(null);
    }

    public PaymentResponse attempt(long order, String reference) {
        return db.query("SELECT * FROM payments WHERE order_id=? AND payment_reference=? FOR UPDATE",
                this::read, order,reference).stream().findFirst().orElse(null);
    }

    public PaymentResponse start(Order order, UUID key, String method, int number) {
        String reference = "SIM-" + UUID.randomUUID();
        db.update("""
                INSERT INTO payments(order_id,attempt_no,payment_reference,request_key,payment_method,amount,currency)
                VALUES (?,?,?,UUID_TO_BIN(?),?,?,?)
                """,order.id(),number,reference,key.toString(),method,order.total(),order.currency());
        return attempt(order.id(),reference);
    }

    public List<Long> lockItems(long order) {
        var ids = db.queryForList("SELECT listing_id FROM order_items WHERE order_id=? ORDER BY listing_id",
                Long.class,order);
        for (long id : ids) db.queryForObject("SELECT id FROM listings WHERE id=? FOR UPDATE",Long.class,id);
        return ids;
    }

    public void finish(String reference, String outcome, LocalDateTime at) {
        db.update("""
                UPDATE payments SET payment_status=?,processed_at=?,updated_at=?,version=version+1,
                    failure_code=IF(?='FAILED','SIMULATED_DECLINE',NULL)
                WHERE payment_reference=? AND payment_status='INITIATED'
                """,outcome,at,at,outcome,reference);
    }

    public boolean sell(long order, long listing, LocalDateTime at) {
        return db.update("""
                UPDATE listings SET listing_status='SOLD',sold_at=?,reserved_order_id=NULL,
                    reservation_expires_at=NULL,updated_at=?,version=version+1
                WHERE id=? AND listing_status='RESERVED' AND reserved_order_id=? AND reservation_expires_at>?
                """,at,at,listing,order,at)==1;
    }

    public void transition(long id, String from, String to, Long actor, LocalDateTime at) {
        db.update("""
                UPDATE orders SET order_status=?,updated_at=?,version=version+1,
                    paid_at=IF(?='PAID',?,paid_at),cancelled_at=IF(?='REFUND_PENDING',?,cancelled_at)
                WHERE id=? AND order_status=?
                """,to,at,to,at,to,at,id,from);
        int sequence = db.queryForObject("SELECT COALESCE(MAX(sequence_no),0)+1 FROM order_status_history WHERE order_id=?",
                Integer.class,id);
        db.update("""
                INSERT INTO order_status_history(order_id,actor_id,sequence_no,from_status,to_status,created_at)
                VALUES (?,?,?,?,?,?)
                """,id,actor,sequence,from,to,at);
    }

    public void prepare(long order) {
        db.update("INSERT INTO deliveries(order_id) VALUES (?)",order);
    }

    public boolean cancelDelivery(long order) {
        return db.update("""
                UPDATE deliveries SET delivery_status='CANCELLED',version=version+1,updated_at=UTC_TIMESTAMP(6)
                WHERE order_id=? AND delivery_status='PREPARING'
                """,order)==1;
    }

    public void refund(String reference, String status, LocalDateTime at) {
        db.update("""
                UPDATE payments SET refund_status=?,refunded_at=IF(?='SUCCEEDED',?,NULL),
                    updated_at=?,version=version+1 WHERE payment_reference=? AND payment_status='SUCCEEDED'
                """, status,status,at,at,reference);
    }
}
