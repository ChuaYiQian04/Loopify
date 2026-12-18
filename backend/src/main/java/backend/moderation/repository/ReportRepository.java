package backend.moderation.repository;

import backend.moderation.dto.request.ReportRequest;
import backend.moderation.dto.response.ReportResponse;
import backend.moderation.dto.response.ReportResponse.AdminInfo;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Repository
@RequiredArgsConstructor
public class ReportRepository {
    private final JdbcTemplate db;
    public record Case(long reporter, long owner, Long listing, String status, Long assigned, long version) {}

    public long listingOwner(long listing) {
        return db.queryForObject("SELECT seller_id FROM listings WHERE id=?", Long.class, listing);
    }

    public boolean lockAccount(long id) {
        return !db.queryForList("SELECT id FROM users WHERE id=? AND deleted_at IS NULL FOR UPDATE",
                Long.class, id).isEmpty();
    }

    public boolean pending(long reporter, ReportRequest input) {
        return db.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM reports WHERE reporter_id=? AND report_status IN ('OPEN','IN_REVIEW')
                    AND (reported_user_id=? OR reported_listing_id=?))
                """, Boolean.class, reporter, input.userId(), input.listingId());
    }

    public void submit(long reporter, ReportRequest input) {
        db.update("""
                INSERT INTO reports(reporter_id,reported_user_id,reported_listing_id,reason_code,details,created_at,updated_at)
                VALUES (?,?,?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6))
                """, reporter, input.userId(), input.listingId(), input.reason().name(), input.details().strip());
    }

    public List<ReportResponse> list(long viewer, boolean admin) {
        String filter = admin
                ? " WHERE r.reporter_id<>? AND COALESCE(r.reported_user_id,l.seller_id)<>?"
                : " WHERE r.reporter_id=?";
        return db.query("""
                SELECT r.*, COALESCE(l.title,u.display_name) AS target, l.moderation_status,
                    COALESCE(l.description,u.bio) AS context_text
                FROM reports r LEFT JOIN listings l ON l.id=r.reported_listing_id
                LEFT JOIN users u ON u.id=r.reported_user_id
                """ + filter + " ORDER BY r.id DESC", (rs,n) -> {
            boolean listing = rs.getObject("reported_listing_id") != null;
            var info = admin ? new AdminInfo(rs.getLong(listing ? "reported_listing_id" : "reported_user_id"),
                    rs.getLong("assigned_admin_id")==viewer, rs.getString("resolution_note"),
                    "HIDDEN".equals(rs.getString("moderation_status")), rs.getString("context_text")) : null;
            return new ReportResponse(rs.getLong("id"), rs.getString("target"), listing,
                    rs.getString("reason_code"), rs.getString("details"), rs.getString("report_status"),
                    rs.getObject("created_at", LocalDateTime.class).toInstant(ZoneOffset.UTC),
                    rs.getObject("updated_at", LocalDateTime.class).toInstant(ZoneOffset.UTC),
                    rs.getLong("version"), info);
        }, admin ? new Object[]{viewer,viewer} : new Object[]{viewer});
    }

    public Case lock(long id) {
        return db.query("""
                SELECT r.*, COALESCE(r.reported_user_id,l.seller_id) AS owner_id FROM reports r
                LEFT JOIN listings l ON l.id=r.reported_listing_id WHERE r.id=? FOR UPDATE
                """, (rs,n) -> new Case(rs.getLong("reporter_id"), rs.getLong("owner_id"),
                rs.getObject("reported_listing_id",Long.class), rs.getString("report_status"),
                rs.getObject("assigned_admin_id",Long.class), rs.getLong("version")), id).stream().findFirst().orElse(null);
    }

    public boolean hide(long listing) {
        return db.update("""
                UPDATE listings SET moderation_status='HIDDEN', updated_at=UTC_TIMESTAMP(6), version=version+1
                WHERE id=? AND moderation_status='VISIBLE' AND deleted_at IS NULL
                """, listing) == 1;
    }

    public void update(long id, long actor, String status, String note, String action) {
        db.update("""
                UPDATE reports SET assigned_admin_id=?,report_status=?,resolution_note=?,
                    resolved_at=IF(?='IN_REVIEW',NULL,UTC_TIMESTAMP(6)),updated_at=UTC_TIMESTAMP(6),version=version+1
                WHERE id=?
                """,actor,status,note,status,id);
        db.update("""
                INSERT INTO audit_logs(actor_id,action_code,resource_type,resource_id,details,created_at)
                VALUES (?,?,'REPORT',?,JSON_OBJECT('status',?),UTC_TIMESTAMP(6))
                """,actor,"REPORT_"+action,id,status);
    }
}
