package backend.marketplace.dto.response;

import java.util.List;

public record CatalogueResponse(
        List<ListingResponse> items,
        long total,
        long page,
        long pages,
        long savedCount,
        List<CategoryResponse> categories,
        List<String> cities,
        List<String> conditions,
        SellerSummary sellerProfile
) {}
