package backend.offer.service;

import backend.offer.repository.OfferRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.*;
import org.springframework.stereotype.Component;

@Component
@EnableScheduling
@RequiredArgsConstructor
public class OfferExpiry {
    private final OfferRepository offers;
    private final OfferService service;

    @Scheduled(fixedDelay = 60000, initialDelay = 60000)
    public void sweep() {
        for (long conversation : offers.due()) service.expireDue(conversation);
    }
}
