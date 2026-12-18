package backend.review.service;

import backend.notification.service.NotificationWriter;
import backend.notification.service.NotificationWriter.OrderEvent;
import backend.fulfilment.repository.DeliveryRepository;
import backend.review.dto.request.ReviewRequest;
import backend.review.dto.response.RatingResponse;
import backend.review.repository.ReviewRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class ReviewService {
    private final NotificationWriter notifications;
    private final DeliveryRepository deliveries;
    private final ReviewRepository reviews;

    @Transactional
    public void submit(long user, long orderId, ReviewRequest input) {
        var order = deliveries.lockOrder(orderId);
        if (order == null || (user != order.buyer() && user != order.seller()))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        long other = user == order.buyer() ? order.seller() : order.buyer();
        if (other == user || !"COMPLETED".equals(order.status()))
            throw new ResponseStatusException(HttpStatus.CONFLICT);

        String comment = input.comment() == null ? "" : input.comment().strip();
        try {
            reviews.create(orderId, user, other, input.rating().intValueExact(), comment.isEmpty() ? null : comment);
        } catch (DuplicateKeyException duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        notifications.order(other, orderId, other == order.seller(), OrderEvent.REVIEWED);
    }

    @Transactional(readOnly = true)
    public RatingResponse ratings(long user) {
        return reviews.ratings(user);
    }
}
