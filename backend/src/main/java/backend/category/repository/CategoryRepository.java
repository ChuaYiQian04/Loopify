package backend.category.repository;

import backend.category.dto.response.CategoryResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public class CategoryRepository {
    private final JdbcTemplate db;

    public CategoryRepository(JdbcTemplate db) {
        this.db = db;
    }

    public List<CategoryResponse> list(boolean includeInactive) {
        return db.query("""
                WITH RECURSIVE tree AS (
                    SELECT id, is_active AS available FROM categories WHERE parent_id IS NULL
                    UNION ALL
                    SELECT c.id, t.available AND c.is_active FROM categories c JOIN tree t ON t.id=c.parent_id
                )
                SELECT c.*, t.available FROM categories c JOIN tree t ON t.id=c.id
                WHERE ? OR t.available ORDER BY c.sort_order, c.name, c.id
                """, (rs, n) -> new CategoryResponse(rs.getLong("id"), rs.getObject("parent_id", Long.class),
                rs.getString("name"), rs.getString("slug"), rs.getBoolean("is_active"),
                rs.getBoolean("available"), rs.getLong("version")), includeInactive);
    }

    // Serialise changes to the small taxonomy, including sibling name checks.
    public void lockTree() {
        db.queryForList("SELECT id FROM categories ORDER BY id FOR UPDATE", Long.class);
    }

    public List<Long> affectedSellers(long category) {
        return db.queryForList("""
                SELECT DISTINCT l.seller_id FROM listings l JOIN categories c ON c.id=l.category_id
                WHERE (c.id=? OR (c.parent_id=? AND c.is_active))
                  AND l.listing_status='ACTIVE' AND l.moderation_status='VISIBLE' AND l.deleted_at IS NULL
                ORDER BY l.seller_id
                """, Long.class, category, category);
    }

    public boolean duplicate(String name, Long parent, Long id) {
        return db.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM categories WHERE name=? AND parent_id <=> ? AND NOT (id <=> ?))
                """, Boolean.class, name, parent, id);
    }

    public long create(String name, String slug, Long parent, boolean active) {
        db.update("INSERT INTO categories(name,slug,parent_id,is_active) VALUES (?,?,?,?)",
                name, slug, parent, active);
        return db.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
    }

    public int update(long id, String name, boolean active, long version) {
        return db.update("""
                UPDATE categories SET name=?,is_active=?,version=version+1,updated_at=UTC_TIMESTAMP(6)
                WHERE id=? AND version=?
                """, name, active, id, version);
    }
}
