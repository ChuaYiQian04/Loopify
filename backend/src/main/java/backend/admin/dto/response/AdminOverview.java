package backend.admin.dto.response;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record AdminOverview(long activeUsers, long suspendedUsers, long activeListings, long hiddenListings,
                            long pendingReports, long pendingRefunds, List<Day> days) {
    public record Day(LocalDate date, long orders, BigDecimal paid) {}
}
