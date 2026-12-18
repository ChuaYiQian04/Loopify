package backend.payment.service;

import backend.notification.service.NotificationWriter;
import backend.notification.service.NotificationWriter.OrderEvent;
import backend.payment.dto.request.*;
import backend.payment.dto.response.PaymentResponse;
import backend.payment.repository.PaymentRepository;
import backend.payment.repository.PaymentRepository.Order;
import backend.purchase.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(isolation = Isolation.READ_COMMITTED)
public class PaymentService {
    private final NotificationWriter notifications;
    private final PaymentRepository payments;
    private final OrderRepository orders;

    private Order owned(long buyer, long id) {
        var order = payments.lock(id,buyer);
        if (order == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return order;
    }

    private ResponseStatusException conflict() {
        return new ResponseStatusException(HttpStatus.CONFLICT);
    }

    public List<PaymentResponse> history(long buyer, long id) {
        var order = owned(buyer,id);
        if ("PENDING_PAYMENT".equals(order.status()) && !payments.now().isBefore(order.due()))
            orders.release(id,null);
        return payments.history(id);
    }

    // A null result allows expiry and cancellation to commit before the controller sends 409.
    public PaymentResponse start(long buyer, long id, PaymentRequest input) {
        var order = owned(buyer,id);
        boolean expired = "PENDING_PAYMENT".equals(order.status()) && !payments.now().isBefore(order.due());
        if (expired) orders.release(id,null);
        var prior = payments.byKey(id,input.key());
        if (prior != null) {
            if (!prior.method().equals(input.method().name())) return null;
            return prior;
        }
        if (expired) return null;
        if (!"PENDING_PAYMENT".equals(order.status())) throw conflict();
        var attempts = payments.history(id);
        if (!attempts.isEmpty() && "INITIATED".equals(attempts.getFirst().status())) throw conflict();
        int number = attempts.isEmpty() ? 1 : attempts.getFirst().attempt()+1;
        return payments.start(order,input.key(),input.method().name(),number);
    }

    public PaymentResponse result(long buyer, long id, String reference, SimulationRequest input) {
        var order = owned(buyer,id);
        var items = payments.lockItems(id);
        var attempt = payments.attempt(id,reference);
        if (attempt == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        String outcome = input.outcome().name();
        if (attempt.status().equals(outcome)) return attempt;
        if (!"PENDING_PAYMENT".equals(order.status()) || !"INITIATED".equals(attempt.status())
                || order.total().compareTo(attempt.amount()) != 0 || !order.currency().equals(attempt.currency()))
            throw conflict();
        var now = payments.now();
        if (!now.isBefore(order.due())) {
            orders.release(id,null);
            return null;
        }
        if ("SUCCEEDED".equals(outcome)) {
            if (items.isEmpty()) throw conflict();
            for (long listing : items) {
                if (!payments.sell(id,listing,now)) throw conflict();
            }
            orders.transition(id,order.status(),"PAID",null,now);
            payments.prepare(id);
            notifications.order(order.seller(), id, true, OrderEvent.SALE);
            notifications.order(buyer, id, false, OrderEvent.PAID);
        } else {
            notifications.order(buyer, id, false, OrderEvent.DECLINED, attempt.attempt());
        }
        payments.finish(reference,outcome,now);
        return payments.attempt(id,reference);
    }

    public PaymentResponse requestRefund(long buyer, long id, String reference) {
        var order = owned(buyer,id);
        var attempt = payments.attempt(id,reference);
        if (attempt == null || !"SUCCEEDED".equals(attempt.status())) throw conflict();
        if ("REFUND_PENDING".equals(order.status()) || "REFUNDED".equals(order.status())) return attempt;
        if (!"PAID".equals(order.status()) || !payments.cancelDelivery(id)) throw conflict();
        var now = payments.now();
        orders.transition(id,"PAID","REFUND_PENDING",buyer,now);
        payments.refund(reference,"PENDING",now);
        notifications.order(buyer, id, false, OrderEvent.REFUND_PENDING);
        notifications.order(order.seller(), id, true, OrderEvent.REFUND_PENDING);
        return payments.attempt(id,reference);
    }

    public PaymentResponse refundResult(long buyer, long id, String reference, SimulationRequest input) {
        var order = owned(buyer,id);
        var attempt = payments.attempt(id,reference);
        if (attempt == null || !"SUCCEEDED".equals(attempt.status())) throw conflict();
        String outcome = input.outcome().name();
        if (attempt.refund().equals(outcome)) return attempt;
        if (!"REFUND_PENDING".equals(order.status())) throw conflict();
        var now = payments.now();
        payments.refund(reference,outcome,now);
        if ("SUCCEEDED".equals(outcome)) {
            orders.transition(id,order.status(),"REFUNDED",null,now);
            notifications.order(buyer, id, false, OrderEvent.REFUNDED);
            notifications.order(order.seller(), id, true, OrderEvent.REFUNDED);
        } else {
            notifications.order(buyer, id, false, OrderEvent.REFUND_FAILED);
        }
        return payments.attempt(id,reference);
    }
}
