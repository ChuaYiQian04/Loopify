package backend.notification.controller;

import backend.notification.dto.response.NotificationPage;
import backend.notification.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationService notifications;

    @GetMapping
    public NotificationPage list(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) Long before) {
        return notifications.list(Long.parseLong(jwt.getSubject()), before == null ? Long.MAX_VALUE : before);
    }

    @GetMapping("/unread")
    public long unread(@AuthenticationPrincipal Jwt jwt) {
        return notifications.unread(Long.parseLong(jwt.getSubject()));
    }

    @PostMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void read(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        notifications.read(Long.parseLong(jwt.getSubject()), id);
    }

    @PostMapping("/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void readAll(@AuthenticationPrincipal Jwt jwt) {
        notifications.readAll(Long.parseLong(jwt.getSubject()));
    }
}
