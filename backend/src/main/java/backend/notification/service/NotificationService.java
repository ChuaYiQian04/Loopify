package backend.notification.service;

import backend.notification.dto.response.NotificationPage;
import backend.notification.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class NotificationService {
    public record Changed(long user) {}
    private static final int PAGE = 20;
    private final NotificationRepository notifications;
    private final ApplicationEventPublisher events;

    public long unread(long user) {
        return notifications.unread(user);
    }

    @Transactional(readOnly = true)
    public NotificationPage list(long user, long before) {
        var items = notifications.list(user, before, PAGE + 1);
        return new NotificationPage(items.subList(0, Math.min(PAGE, items.size())), items.size() > PAGE, unread(user));
    }

    @Transactional
    public void read(long user, long id) {
        if (!notifications.markRead(user, id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        events.publishEvent(new Changed(user));
    }

    @Transactional
    public void readAll(long user) {
        if (notifications.markAll(user) > 0) events.publishEvent(new Changed(user));
    }
}
