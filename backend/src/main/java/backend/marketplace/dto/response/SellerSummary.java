package backend.marketplace.dto.response;

import java.time.Instant;

public record SellerSummary(long id, String name, String bio, String avatar, Instant joined,
                            long active, long sold) {}
