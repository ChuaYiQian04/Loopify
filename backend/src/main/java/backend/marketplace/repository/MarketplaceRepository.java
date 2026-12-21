package backend.marketplace.repository;

import backend.marketplace.dto.request.ListingSearchRequest;
import backend.marketplace.dto.response.CategoryResponse;
import backend.marketplace.dto.response.SellerSummary;
import backend.marketplace.dto.response.ListingResponse;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

@Repository
public class MarketplaceRepository {
    public record Filters(List<String> cities, List<String> conditions) {}
    public record ListingPage(List<ListingResponse> items, long total, long page, long pages) {}

    // Start at active roots so deactivating a parent hides its whole subtree.
    public static final String TREE = """
            WITH RECURSIVE active AS (
                SELECT id, name, slug, sort_order, name AS root_name, slug AS root_slug, sort_order AS root_sort FROM categories WHERE parent_id IS NULL AND is_active
                UNION ALL
                SELECT c.id, c.name, c.slug, c.sort_order, parent.root_name, parent.root_slug, parent.root_sort FROM categories c
                JOIN active parent ON parent.id = c.parent_id WHERE c.is_active
            )
            """;
    private static final String PUBLIC_JOINS = """
             JOIN active c ON c.id = l.category_id
             JOIN users u ON u.id = l.seller_id
             WHERE l.listing_status = 'ACTIVE' AND l.moderation_status = 'VISIBLE'
               AND l.deleted_at IS NULL AND u.account_status = 'ACTIVE' AND u.deleted_at IS NULL
            """;
    private static final String VISIBLE = " FROM listings l " + PUBLIC_JOINS;
    private static final String COVER = """
            (SELECT storage_key FROM listing_images WHERE listing_id = l.id ORDER BY position LIMIT 1)
            """;
    private static final String SAVED = """
            EXISTS (SELECT 1 FROM favourites f WHERE f.user_id = :viewer AND f.listing_id = l.id)
            """;
    private final NamedParameterJdbcTemplate db;

    public MarketplaceRepository(NamedParameterJdbcTemplate db) {
        this.db = db;
    }

    public Filters filters() {
        var cities = new TreeSet<String>();
        var conditions = new TreeSet<String>();
        db.query(TREE + "SELECT DISTINCT l.city, l.item_condition " + VISIBLE, rs -> {
            cities.add(rs.getString(1));
            conditions.add(label(rs.getString(2)));
        });
        return new Filters(List.copyOf(cities), List.copyOf(conditions));
    }

    public List<CategoryResponse> categories() {
        return db.query(TREE + "SELECT c.root_slug, c.root_name, count(*), min(" + COVER + ") "
                + VISIBLE
                + " GROUP BY c.root_slug, c.root_name, c.root_sort ORDER BY c.root_sort, c.root_name",
                (rs, row) -> new CategoryResponse(rs.getString(1), rs.getString(2), rs.getLong(3), rs.getString(4)));
    }

    public long countFavourites(long viewer) {
        return count(VISIBLE + " AND " + SAVED, new MapSqlParameterSource("viewer", viewer));
    }

    // Only sellers with public inventory or visible sales have public profiles.
    public SellerSummary seller(long id) {
        return db.query(TREE + """
                SELECT u.id, u.display_name, u.bio, u.avatar_url, u.created_at,
                       SUM(l.listing_status='ACTIVE'), SUM(l.listing_status='SOLD')
                FROM users u JOIN listings l ON l.seller_id=u.id JOIN active c ON c.id=l.category_id
                WHERE u.id=:id AND u.account_status='ACTIVE' AND u.deleted_at IS NULL
                  AND l.listing_status IN ('ACTIVE','SOLD') AND l.moderation_status='VISIBLE'
                  AND l.deleted_at IS NULL
                GROUP BY u.id
                """, Map.of("id", id), (rs, row) -> new SellerSummary(id, rs.getString(2),
                rs.getString(3), rs.getString(4), rs.getObject(5, LocalDateTime.class).toInstant(ZoneOffset.UTC),
                rs.getLong(6), rs.getLong(7))).stream().findFirst().orElse(null);
    }

    public ListingPage findListings(Long viewer, ListingSearchRequest search, int pageSize) {
        var args = new MapSqlParameterSource("viewer", viewer);

        String from = VISIBLE;
        String order = "l.created_at DESC";
        if ("Favourites".equals(search.section())) {
            from += " AND " + SAVED;
        } else if ("Recently viewed".equals(search.section())) {
            if (viewer != null) {
                from = " FROM listing_views v JOIN listings l ON v.listing_id = l.id "
                        + PUBLIC_JOINS
                        + " AND v.user_id = :viewer AND v.last_viewed_at >= UTC_TIMESTAMP() - INTERVAL 90 DAY";
                order = "v.last_viewed_at DESC";
            } else if (search.recent() != null && !search.recent().isEmpty()) {
                args.addValue("recent", search.recent().stream().limit(50).toList());
                from += " AND l.id IN (:recent)";
                order = "FIELD(l.id, :recent)";
            } else {
                from += " AND FALSE";
            }
        }
        if (search.listing() != null) {
            from += " AND l.id = :listing";
            args.addValue("listing", search.listing());
        }
        if (search.seller() != null) {
            from += " AND l.seller_id = :seller";
            args.addValue("seller", search.seller());
        }
        if (search.category() != null) {
            from += " AND (c.slug = :category OR c.root_slug = :category)";
            args.addValue("category", search.category());
        }
        if (search.city() != null) {
            from += " AND l.city = :city";
            args.addValue("city", search.city());
        }
        if (search.condition() != null) {
            from += " AND l.item_condition = :condition";
            args.addValue("condition", search.condition().toUpperCase(java.util.Locale.ROOT).replace(' ', '_'));
        }
        if (search.min() != null) {
            from += " AND l.price >= :min";
            args.addValue("min", search.min());
        }
        if (search.max() != null) {
            from += " AND l.price <= :max";
            args.addValue("max", search.max());
        }
        if (search.q() != null && !search.q().isBlank()) {
            String[] terms = search.q().strip().split("\\s+", 12);
            for (int i = 0; i < terms.length; i++) {
                from += " AND LOCATE(:term" + i + ", CONCAT_WS(' ', l.title, l.description, u.display_name, c.name, l.city)) > 0";
                args.addValue("term" + i, terms[i]);
            }
        }
        if ("1".equals(search.sort())) order = "l.price ASC";
        if ("2".equals(search.sort())) order = "l.price DESC";
        if ("popular".equals(search.sort())) order = "views_total DESC, l.created_at DESC";
        long total = count(from, args);
        long pages = (total + pageSize - 1) / pageSize;
        long page = Math.max(1, Math.min(pages, search.page() == null ? 1 : search.page()));
        args.addValue("size", pageSize).addValue("offset", (page - 1) * pageSize);
        var items = db.query(TREE + """
                SELECT l.id, l.title, l.description, l.price, l.city, l.item_condition,
                       u.id AS seller_id, u.display_name, u.bio, u.avatar_url, l.created_at, l.state_region,
                       l.allows_pickup, l.allows_courier, l.courier_fee, c.slug,
                       (SELECT COALESCE(SUM(lv.view_count), 0) FROM listing_views lv
                        WHERE lv.listing_id=l.id AND lv.user_id<>l.seller_id) AS views_total,
                """ + COVER + " AS image, " + SAVED + " AS saved " + from
                + " ORDER BY " + order + ", l.id DESC LIMIT :size OFFSET :offset", args,
                (rs, row) -> new ListingResponse(rs.getLong("id"), rs.getString("title"),
                        rs.getString("description"), rs.getBigDecimal("price"), rs.getString("city"),
                        label(rs.getString("item_condition")), rs.getLong("seller_id"),
                        rs.getString("display_name"), rs.getString("bio"), rs.getString("avatar_url"),
                        rs.getObject("created_at", LocalDateTime.class).toInstant(ZoneOffset.UTC),
                        rs.getString("image"), rs.getString("state_region"), rs.getBoolean("allows_pickup"),
                        rs.getBoolean("allows_courier"), rs.getBigDecimal("courier_fee"), rs.getBoolean("saved"),
                        rs.getString("slug"), rs.getLong("views_total")));
        return new ListingPage(items, total, page, pages);
    }

    private long count(String from, MapSqlParameterSource args) {
        return db.queryForObject(TREE + "SELECT count(*) " + from, args, Long.class);
    }

    private static String label(String code) {
        return code.charAt(0) + code.substring(1).toLowerCase(java.util.Locale.ROOT).replace('_', ' ');
    }

    public List<String> photos(long id) {
        return db.queryForList(TREE + "SELECT i.storage_key FROM listing_images i JOIN listings l ON l.id=i.listing_id "
                + PUBLIC_JOINS + " AND l.id=:id ORDER BY i.position", Map.of("id", id), String.class);
    }

    public boolean publicPhoto(String key) {
        return count(VISIBLE + " AND EXISTS (SELECT 1 FROM listing_images i WHERE i.listing_id=l.id AND i.storage_key=:key)",
                new MapSqlParameterSource("key", key)) > 0;
    }

    public long visibleCount() {
        return db.queryForObject(TREE + "SELECT COUNT(*)" + VISIBLE, Map.of(), Long.class);
    }

    public boolean lockVisibleListing(long id) {
        return !db.queryForList(TREE + "SELECT l.id " + VISIBLE + " AND l.id = :id FOR SHARE",
                Map.of("id", id), Long.class).isEmpty();
    }

    public void addFavourite(long viewer, long id) {
        db.update("""
                INSERT INTO favourites(user_id, listing_id) VALUES (:viewer, :id)
                ON DUPLICATE KEY UPDATE listing_id = :id
                """, Map.of("viewer", viewer, "id", id));
    }

    public void removeFavourite(long viewer, long id) {
        db.update("DELETE FROM favourites WHERE user_id = :viewer AND listing_id = :id",
                Map.of("viewer", viewer, "id", id));
    }

    public void recordView(long viewer, long id) {
        db.update("""
                INSERT INTO listing_views(user_id, listing_id, last_viewed_at) VALUES (:viewer, :id, UTC_TIMESTAMP(6))
                ON DUPLICATE KEY UPDATE
                  view_count = view_count + IF(last_viewed_at < UTC_TIMESTAMP(6) - INTERVAL 1 MINUTE, 1, 0),
                  last_viewed_at = UTC_TIMESTAMP(6)
                """, Map.of("viewer", viewer, "id", id));
    }
}
