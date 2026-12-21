package backend.marketplace.dto.request;

import java.math.BigDecimal;
import java.util.List;

public record ListingSearchRequest(
        String q,
        String category,
        String condition,
        String city,
        BigDecimal min,
        BigDecimal max,
        Integer page,
        String sort,
        String section,
        Long seller,
        Long listing,
        List<Long> recent
) {}
