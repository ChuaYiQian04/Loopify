package backend.websocket;

import backend.notification.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import tools.jackson.databind.ObjectMapper;

@Component
@RequiredArgsConstructor
public class InboxPublisher {
    private final SimpMessagingTemplate broker;
    private final ObjectMapper json;

    @TransactionalEventListener
    public void refreshNotifications(NotificationService.Changed update) {
        broker.convertAndSendToUser(Long.toString(update.user()), "/queue/notifications", "refresh");
    }

    @TransactionalEventListener
    public void publish(InboxUpdate update) {
        String payload = json.writeValueAsString(update);
        for (long user : new long[]{update.buyer(), update.seller()}) {
            broker.convertAndSendToUser(Long.toString(user), "/queue/inbox", payload);
        }
    }
}
