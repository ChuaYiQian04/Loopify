package backend.purchase.service;

import backend.purchase.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ReservationExpiry {
    private final OrderRepository orders;
    private final PurchaseService purchases;

    @Scheduled(fixedDelay = 15000, initialDelay = 15000)
    public void sweep() {
        expire(null);
    }

    public void expire(Long buyer) {
        for (long id : orders.overdue(buyer)) purchases.release(id, null);
    }
}
