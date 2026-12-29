package backend.chat.controller;

import backend.moderation.dto.response.BlockedUser;
import backend.chat.dto.request.*;
import backend.chat.dto.response.*;
import backend.chat.service.ChatService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ChatController {
    private final ChatService chats;

    @GetMapping("/users/me/blocks")
    public List<BlockedUser> blockedUsers(@AuthenticationPrincipal Jwt jwt) {
        return chats.blockedUsers(Long.parseLong(jwt.getSubject()));
    }

    @GetMapping("/users/me/blocks/{other}")
    public boolean blockedByMe(@AuthenticationPrincipal Jwt jwt, @PathVariable long other) {
        return chats.blockedBy(Long.parseLong(jwt.getSubject()), other);
    }

    @PutMapping("/users/me/blocks/{other}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void blockUser(@AuthenticationPrincipal Jwt jwt, @PathVariable long other) {
        chats.setUserBlock(Long.parseLong(jwt.getSubject()), other, true);
    }

    @DeleteMapping("/users/me/blocks/{other}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unblockUser(@AuthenticationPrincipal Jwt jwt, @PathVariable long other) {
        chats.setUserBlock(Long.parseLong(jwt.getSubject()), other, false);
    }

    @GetMapping("/conversations")
    public List<ConversationResponse> inbox(@AuthenticationPrincipal Jwt jwt) {
        return chats.inbox(Long.parseLong(jwt.getSubject()));
    }

    @PostMapping("/listings/{listing}/conversation")
    public long start(@AuthenticationPrincipal Jwt jwt, @PathVariable long listing) {
        return chats.start(Long.parseLong(jwt.getSubject()),listing);
    }

    @GetMapping("/conversations/{id}")
    public ThreadResponse thread(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                                 @RequestParam(required = false) Instant before) {
        return chats.thread(Long.parseLong(jwt.getSubject()),id,before);
    }

    @PostMapping("/conversations/{id}/messages")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void send(@AuthenticationPrincipal Jwt jwt, @PathVariable long id, @Valid @RequestBody MessageRequest body) {
        chats.send(Long.parseLong(jwt.getSubject()),id,body);
    }

    @PutMapping("/conversations/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void read(@AuthenticationPrincipal Jwt jwt, @PathVariable long id, @Valid @RequestBody ReadRequest input) {
        chats.read(Long.parseLong(jwt.getSubject()),id,input.through());
    }

    @PutMapping("/conversations/{id}/block")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void block(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        chats.block(Long.parseLong(jwt.getSubject()),id,true);
    }

    @DeleteMapping("/conversations/{id}/block")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unblock(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        chats.block(Long.parseLong(jwt.getSubject()),id,false);
    }
}
