package backend.user.repository;

import backend.user.dto.request.AddressRequest;
import backend.user.dto.response.AddressResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.DataClassRowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@Repository
@RequiredArgsConstructor
public class AddressRepository {
    private final NamedParameterJdbcTemplate db;
    private static final String SELECT = """
            SELECT id,label,recipient_name,phone,line1,line2,city,state_region,postal_code,country_code,updated_at
            FROM addresses WHERE user_id=:owner
            """;
    private static final DataClassRowMapper<AddressResponse> ROW = new DataClassRowMapper<>(AddressResponse.class);

    public List<AddressResponse> list(long owner) {
        return db.query(SELECT + " ORDER BY updated_at DESC,id DESC", Map.of("owner", owner), ROW);
    }

    public AddressResponse get(long owner, long id) {
        return db.query(SELECT + " AND id=:id", Map.of("owner", owner, "id", id), ROW)
                .stream().findFirst().orElse(null);
    }

    public long create(long owner, AddressRequest input) {
        var keys = new GeneratedKeyHolder();
        db.update("""
                INSERT INTO addresses (user_id,label,recipient_name,phone,line1,line2,city,state_region,postal_code,country_code)
                VALUES (:owner,:label,:recipientName,:phone,:line1,:line2,:city,:stateRegion,:postalCode,:countryCode)
                """, params(owner, null, input), keys);
        return Objects.requireNonNull(keys.getKey()).longValue();
    }

    public int update(long owner, long id, AddressRequest input) {
        return db.update("""
                UPDATE addresses SET label=:label, recipient_name=:recipientName, phone=:phone,
                line1=:line1, line2=:line2, city=:city, state_region=:stateRegion,
                postal_code=:postalCode, country_code=:countryCode,
                updated_at=GREATEST(UTC_TIMESTAMP(6), updated_at + INTERVAL 1 MICROSECOND)
                WHERE user_id=:owner AND id=:id AND updated_at=:updatedAt
                """, params(owner, id, input));
    }

    private MapSqlParameterSource params(long owner, Long id, AddressRequest input) {
        return new MapSqlParameterSource("owner", owner).addValue("id", id)
                .addValue("label", input.label()).addValue("recipientName", input.recipientName())
                .addValue("phone", input.phone()).addValue("line1", input.line1()).addValue("line2", input.line2())
                .addValue("city", input.city()).addValue("stateRegion", input.stateRegion())
                .addValue("postalCode", input.postalCode()).addValue("countryCode", input.countryCode())
                .addValue("updatedAt", input.updatedAt());
    }

    public int delete(long owner, long id, LocalDateTime updatedAt) {
        return db.update("DELETE FROM addresses WHERE user_id=:owner AND id=:id AND updated_at=:updatedAt",
                Map.of("owner", owner, "id", id, "updatedAt", updatedAt));
    }
}
