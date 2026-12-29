package backend.admin.service;

import backend.admin.dto.request.ModerationRequest;
import backend.admin.dto.request.RecordSection;
import backend.admin.dto.response.AdminOverview;
import backend.admin.dto.response.AdminPage;
import backend.admin.repository.AdminRepository;
import backend.admin.repository.AuditRepository;
import backend.common.exception.InvalidFieldException;
import backend.marketplace.repository.MarketplaceRepository;
import backend.notification.service.NotificationWriter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import static backend.admin.dto.request.ModerationRequest.Action.*;

@Service
@RequiredArgsConstructor
public class AdminService {
    private final AdminRepository admin;
    private final AuditRepository audit;
    private final MarketplaceRepository marketplace;
    private final NotificationWriter notifications;

    @Transactional(readOnly = true)
    public AdminOverview overview(int days) {
        if (days != 7 && days != 30) throw new InvalidFieldException("days","Choose 7 or 30 days.");
        return admin.overview(days, marketplace.visibleCount());
    }

    @Transactional(readOnly = true)
    public AdminPage<?> page(long actor, RecordSection section, String query, String status, int page) {
        String search = query.strip();
        return switch (section) {
            case users -> admin.members(search, status, page);
            case listings -> admin.listings(actor, search, status, page);
            case orders -> admin.orders(search, status, page);
            case payments -> admin.payments(search, status, page);
            case activity -> admin.activity(search, status, page);
        };
    }

    @Transactional
    public void account(long actor, long user, ModerationRequest input) {
        if (actor == user) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        boolean suspend = input.action() == SUSPEND;
        if (!suspend && input.action() != REACTIVATE)
            throw new InvalidFieldException("action","Choose an account action.");
        if (!admin.account(user,input.version(),suspend ? "ACTIVE" : "SUSPENDED",suspend ? "SUSPENDED" : "ACTIVE"))
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        audit.record(actor,input.action().name(),"USER",user,input.reason().name());
    }

    @Transactional
    public void listing(long actor, long id, ModerationRequest input) {
        boolean hide = input.action() == HIDE;
        if (!hide && input.action() != RESTORE)
            throw new InvalidFieldException("action","Choose a listing action.");
        Long owner = admin.listing(id,input.version(),hide ? "VISIBLE" : "HIDDEN",hide ? "HIDDEN" : "VISIBLE");
        if (owner == null) throw new ResponseStatusException(HttpStatus.CONFLICT);
        if (owner == actor) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        audit.record(actor,input.action().name(),"LISTING",id,input.reason().name());
        notifications.listingVisibility(owner,id,input.version()+1,hide);
    }
}
