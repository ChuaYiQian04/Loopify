package backend.fulfilment.service;

import backend.notification.service.NotificationWriter;
import backend.notification.service.NotificationWriter.OrderEvent;
import backend.fulfilment.dto.request.ShipmentRequest;
import backend.fulfilment.repository.DeliveryRepository;
import backend.fulfilment.repository.DeliveryRepository.Order;
import backend.purchase.dto.response.OrderResponse;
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
public class FulfilmentService {
    private final NotificationWriter notifications;
    private final DeliveryRepository deliveries;
    private final OrderRepository orders;

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public List<OrderResponse> sales(long seller) {
        return orders.sales(seller);
    }

    // Refunds use the same order lock before changing the delivery.
    private Order lock(long id, long user, boolean seller) {
        var order = deliveries.lockOrder(id);
        if (order == null || (seller ? order.seller() : order.buyer()) != user)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return order;
    }

    public void dispatch(long seller, long id, ShipmentRequest shipment) {
        var order = lock(id, seller, true);
        boolean courier = "COURIER".equals(order.method());
        if (courier != (shipment != null)) throw new ResponseStatusException(HttpStatus.CONFLICT);
        var delivery = deliveries.lockDelivery(id);
        if (delivery == null) throw new ResponseStatusException(HttpStatus.CONFLICT);
        if ("FULFILLING".equals(order.status())) {
            if (!courier && "READY_FOR_PICKUP".equals(delivery.status())) return;
            if (courier && "SHIPPED".equals(delivery.status()) && shipment.courier().strip().equals(delivery.courier())
                    && shipment.tracking().strip().equals(delivery.tracking())) return;
        }
        if (!"PAID".equals(order.status()) || !"PREPARING".equals(delivery.status()))
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        var now = deliveries.now();
        if (courier) deliveries.ship(id, shipment.courier().strip(), shipment.tracking().strip(), now);
        else deliveries.ready(id, now);
        orders.transition(id, "PAID", "FULFILLING", seller, now);
        notifications.order(order.buyer(), id, false, courier ? OrderEvent.SHIPPED : OrderEvent.READY);
    }

    public void confirm(long buyer, long id) {
        var order = lock(id, buyer, false);
        var delivery = deliveries.lockDelivery(id);
        if (delivery == null) throw new ResponseStatusException(HttpStatus.CONFLICT);
        boolean courier = "COURIER".equals(order.method());
        String expected = courier ? "SHIPPED" : "READY_FOR_PICKUP";
        String completed = courier ? "DELIVERED" : "COLLECTED";
        if ("COMPLETED".equals(order.status()) && completed.equals(delivery.status())) return;
        if (!"FULFILLING".equals(order.status()) || !expected.equals(delivery.status()))
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        var now = deliveries.now();
        deliveries.confirm(id, completed, now);
        orders.transition(id, "FULFILLING", "COMPLETED", buyer, now);
        notifications.order(order.seller(), id, true, OrderEvent.COMPLETED);
        notifications.order(buyer, id, false, OrderEvent.COMPLETED);
    }
}
