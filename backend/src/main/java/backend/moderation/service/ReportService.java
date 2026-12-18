package backend.moderation.service;

import backend.common.exception.InvalidFieldException;
import backend.marketplace.repository.MarketplaceRepository;
import backend.moderation.dto.request.DecisionRequest;
import backend.moderation.dto.request.ReportRequest;
import backend.moderation.dto.response.ReportResponse;
import backend.moderation.repository.ReportRepository;
import backend.notification.service.NotificationWriter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import static backend.moderation.dto.request.DecisionRequest.Action.*;

@Service
@RequiredArgsConstructor
public class ReportService {
    private final ReportRepository reports;
    private final MarketplaceRepository marketplace;
    private final NotificationWriter notifications;

    public List<ReportResponse> list(long user, boolean admin) {
        return reports.list(user, admin);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void submit(long reporter, ReportRequest input) {
        if ((input.userId() == null) == (input.listingId() == null))
            throw new InvalidFieldException("target", "Choose one user or listing.");
        if (input.userId() != null && input.reason() == ReportRequest.Reason.PROHIBITED_ITEM)
            throw new InvalidFieldException("reason", "Report prohibited items on the listing.");
        // Serialize retries on the reporter. Lock user pairs in ID order, before listings.
        if (input.userId() != null) {
            long other = input.userId();
            if (reporter == other) throw new InvalidFieldException("target", "You cannot report yourself.");
            if (!reports.lockAccount(Math.min(reporter, other)) || !reports.lockAccount(Math.max(reporter, other)))
                throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        } else {
            if (!reports.lockAccount(reporter) || !marketplace.lockVisibleListing(input.listingId()))
                throw new ResponseStatusException(HttpStatus.NOT_FOUND);
            if (reports.listingOwner(input.listingId()) == reporter)
                throw new InvalidFieldException("target", "You cannot report your own listing.");
        }
        if (reports.pending(reporter, input)) throw new ResponseStatusException(HttpStatus.CONFLICT);
        reports.submit(reporter, input);
    }

    @Transactional
    public void decide(long admin, long id, DecisionRequest input) {
        var item = reports.lock(id);
        if (item == null || item.reporter() == admin || item.owner() == admin)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        if (input.version() != item.version()) throw new ResponseStatusException(HttpStatus.CONFLICT);
        var action = input.action();
        if (action == CLAIM) {
            if (!"OPEN".equals(item.status())) throw new ResponseStatusException(HttpStatus.CONFLICT);
            reports.update(id, admin, "IN_REVIEW", null, action.name());
            notifications.report(item.reporter(), id, "IN_REVIEW");
            return;
        }
        if (!"IN_REVIEW".equals(item.status())) throw new ResponseStatusException(HttpStatus.CONFLICT);
        if (!Long.valueOf(admin).equals(item.assigned())) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (input.note() == null || input.note().isBlank())
            throw new InvalidFieldException("note", "Enter a private decision note.");
        if (action == HIDE_LISTING) {
            if (item.listing() == null) throw new InvalidFieldException("action", "Choose a listing report.");
            if (!reports.hide(item.listing())) throw new ResponseStatusException(HttpStatus.CONFLICT);
            notifications.listingHidden(item.owner(), item.listing(), id);
        }
        if (action == WARN_USER) {
            if (item.listing() != null) throw new InvalidFieldException("action", "Choose a user report.");
            notifications.warning(item.owner(), id);
        }
        String status = action == DISMISS ? "DISMISSED" : "RESOLVED";
        reports.update(id, admin, status, input.note().strip(), action.name());
        notifications.report(item.reporter(), id, status);
    }
}
