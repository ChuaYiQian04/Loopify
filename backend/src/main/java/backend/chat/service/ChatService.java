package backend.chat.service;

import backend.notification.service.NotificationWriter;
import backend.chat.dto.request.MessageRequest;
import backend.chat.dto.response.*;
import backend.chat.repository.ChatRepository;
import backend.offer.service.OfferService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ChatService {
    private final NotificationWriter notifications;
    private final ChatRepository chats;
    private final ChatAccess access;
    private final OfferService offers;
    private static final int PAGE = 50;

    public List<ConversationResponse> inbox(long user) {
        return chats.conversations(user,null);
    }

    // Recheck blocks and retry keys after waiting for both account locks.
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public long start(long user, long listing) {
        Long seller = chats.seller(listing);
        if (seller == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        access.lockForInteraction(user,seller,listing,true);
        return chats.open(listing,user);
    }

    @Transactional(isolation = Isolation.REPEATABLE_READ)
    public ThreadResponse thread(long user, long id, Instant before) {
        var pair = access.participant(user,id);
        var offer = offers.current(pair);
        var conversation = chats.conversations(user,id).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        var rows = chats.history(user,id,before,PAGE+1);
        return new ThreadResponse(conversation,rows.subList(0,Math.min(rows.size(),PAGE)).reversed(),
                rows.size()>PAGE,offer);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void send(long user, long id, MessageRequest input) {
        var pair = access.participant(user,id);
        access.lockForInteraction(pair.buyer(),pair.seller(),pair.listing(),false);
        var previous = chats.previous(user,input.key());
        String body = input.body().strip();
        if (previous != null) {
            if (previous.conversation() == id && previous.body().equals(body)) return;
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        chats.send(id,user,input.key(),body,chats.nextTime(id));
        notifications.message(pair, user, input.key());
        access.notifyParticipants(pair,body);
    }

    @Transactional
    public void read(long user, long id, Instant through) {
        var pair = access.participant(user,id);
        if (chats.read(pair,user,through)) access.notifyParticipants(pair,null);
    }

    @Transactional
    public void block(long user, long id, boolean block) {
        var pair = access.participant(user,id);
        long other = pair.other(user);
        access.lockUsers(user,other,false);
        chats.block(user,other,block);
        access.notifyParticipants(pair,null);
    }
}
