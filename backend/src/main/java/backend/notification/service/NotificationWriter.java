package backend.notification.service;

import backend.chat.repository.ChatRepository.Participants;
import backend.notification.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

// Save with the business change. Only the refresh signal travels over the socket after commit.
@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
public class NotificationWriter {
    private final NotificationRepository notifications;
    private final ApplicationEventPublisher events;

    public enum OrderEvent {
        PLACED("ORDER", "Order placed", "Complete payment before the reservation expires."),
        CANCELLED("ORDER", "Order cancelled", "The reservation has been released."),
        EXPIRED("ORDER", "Reservation expired", "The payment deadline passed."),
        PAID("PAYMENT", "Payment successful", "Your payment was recorded."),
        SALE("ORDER", "New paid order", "Prepare the items for delivery or pickup."),
        DECLINED("PAYMENT", "Payment declined", "Try again before the payment deadline."),
        REFUND_PENDING("PAYMENT", "Refund requested", "Fulfilment has been cancelled."),
        REFUND_FAILED("PAYMENT", "Refund failed", "Review the payment and try again."),
        REFUNDED("PAYMENT", "Refund complete", "The payment has been refunded."),
        SHIPPED("DELIVERY", "Order shipped", "View the courier and tracking details."),
        READY("DELIVERY", "Ready for pickup", "Collect your items at the agreed location."),
        COMPLETED("ORDER", "Order completed", "You can now leave a review."),
        REVIEWED("REVIEW", "New review", "Your trading partner left a review.");

        final String type, title, body;
        OrderEvent(String type, String title, String body) {
            this.type = type;
            this.title = title;
            this.body = body;
        }
    }

    public void order(long user, long id, boolean sales, OrderEvent event) {
        order(user, id, sales, event, 0);
    }

    public void order(long user, long id, boolean sales, OrderEvent event, int attempt) {
        save(user, event.type, "order:" + id + ":" + event + ":" + attempt, event.title,
                "Order #" + id + " · " + event.body, sales ? "SALES" : "PURCHASES", id);
    }

    public void message(Participants pair, long sender, UUID key) {
        save(pair.other(sender), "MESSAGE", "message:" + sender + ":" + key,
                "New message", "Open the conversation to read the message.", "CHAT", pair.id());
    }

    public void offer(long recipient, long chat, long offer, long sequence, String status) {
        String title = switch (status) {
            case "PROPOSED" -> "New offer";
            case "COUNTERED" -> "New counteroffer";
            case "REJECTED" -> "Offer declined";
            case "ACCEPTED" -> "Offer accepted";
            case "WITHDRAWN" -> "Offer withdrawn";
            case "CONSUMED" -> "Offer used at checkout";
            case "EXPIRED" -> "Offer expired";
            default -> throw new IllegalArgumentException(status);
        };
        save(recipient, "OFFER", "offer:" + offer + ":" + sequence, title,
                "View the negotiation in Messages.", "CHAT", chat);
    }

    public void category(long seller, long id, long version, String name, boolean active) {
        save(seller, "ADMIN", "category:" + id + ":" + version,
                active ? "Category restored" : "Category hidden",
                "An administrator updated " + name + ". Check your listings.", "LISTINGS", id);
    }

    public void report(long reporter, long report, String status) {
        String title = switch (status) {
            case "IN_REVIEW" -> "Report under review";
            case "DISMISSED" -> "Report dismissed";
            case "RESOLVED" -> "Report resolved";
            default -> throw new IllegalArgumentException(status);
        };
        save(reporter, "ADMIN", "report:" + report + ":" + status, title,
                "Check report #" + report + " in My account.", "REPORTS", report);
    }

    public void listingVisibility(long seller, long listing, long version, boolean hidden) {
        save(seller, "ADMIN", "visibility:" + listing + ":" + version,
                hidden ? "Listing hidden" : "Listing restored",
                "An administrator changed the visibility of listing #" + listing + ".", "LISTINGS", listing);
    }

    public void listingHidden(long seller, long listing, long report) {
        save(seller, "ADMIN", "listing-hidden:" + report, "Listing hidden",
                "An administrator hid listing #" + listing + " from the marketplace.", "LISTINGS", listing);
    }

    public void warning(long user, long report) {
        save(user, "ADMIN", "warning:" + report, "Account warning",
                "A moderator issued a warning. Keep messages respectful and listings accurate.", null, 0);
    }

    private void save(long user, String type, String key, String title, String body, String destination, long target) {
        notifications.insert(user, type, key, title, body, destination, target);
        events.publishEvent(new NotificationService.Changed(user));
    }
}
