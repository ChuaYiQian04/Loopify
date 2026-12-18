package backend.offer.service;

import backend.notification.service.NotificationWriter;
import backend.chat.repository.ChatRepository;
import backend.chat.repository.ChatRepository.Participants;
import backend.chat.service.ChatAccess;
import backend.common.exception.InvalidFieldException;
import backend.offer.dto.request.OfferRequest;
import backend.offer.dto.response.OfferResponse;
import backend.offer.repository.OfferRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.ZoneOffset;
import static backend.offer.dto.request.OfferRequest.Action.*;

@Service
@RequiredArgsConstructor
public class OfferService {
    private final NotificationWriter notifications;
    private final ChatAccess access;
    private final ChatRepository chats;
    private final OfferRepository offers;

    private boolean expire(Participants pair, OfferResponse current) {
        if (current == null || current.expiresAt().isAfter(offers.now().toInstant(ZoneOffset.UTC))) return false;
        var at = chats.nextTime(pair.id());
        offers.change(current.id(),"EXPIRED",current.amount(),current.proposer(),at);
        offers.record(current.id(),null,current.version()+2,"EXPIRED",current.amount(),null,at);
        notifications.offer(pair.buyer(), pair.id(), current.id(), current.version()+2, "EXPIRED");
        notifications.offer(pair.seller(), pair.id(), current.id(), current.version()+2, "EXPIRED");
        access.notifyParticipants(pair,null);
        return true;
    }

    @Transactional
    public void expireDue(long conversation) {
        var pair = chats.participants(conversation);
        if (pair == null) return;
        chats.lockListing(pair.listing());
        expire(pair,offers.current(pair,true));
    }

    public OfferResponse current(Participants pair) {
        var current = offers.current(pair,false);
        if (current != null && !current.expiresAt().isAfter(offers.now().toInstant(ZoneOffset.UTC))) {
            chats.lockListing(pair.listing());
            current = offers.current(pair,true);
            if (expire(pair,current)) return null;
        }
        return current;
    }

    // Return false for a late response so the expiry event commits before the HTTP conflict.
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public boolean act(long user, long conversation, OfferRequest input) {
        var pair = access.participant(user,conversation);
        var action = input.action();
        boolean pricing = action == PROPOSE || action == COUNTER;
        if (pricing != (input.amount() != null)) throw new InvalidFieldException("amount","Check the proposed amount.");
        access.lockForInteraction(pair.buyer(),pair.seller(),pair.listing(),action != REJECT && action != WITHDRAW);
        var current = offers.current(pair,true);
        if (expire(pair,current)) current = null;
        String note = input.note() == null ? null : input.note().strip();
        if (action == PROPOSE) {
            if (user != pair.buyer()) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
            if (current != null || input.offerId() != null || input.version() != null) {
                throw new ResponseStatusException(HttpStatus.CONFLICT);
            }
            var at = chats.nextTime(conversation);
            long id = offers.propose(pair,input.amount(),at);
            offers.record(id,user,1,"PROPOSED",input.amount(),note,at);
            notifications.offer(pair.seller(), conversation, id, 1, "PROPOSED");
        } else {
            if (current == null || !Long.valueOf(current.id()).equals(input.offerId())
                    || !Long.valueOf(current.version()).equals(input.version()) || current.status().equals("ACCEPTED")) {
                return false;
            }
            if ((current.proposer() == user) != (action == WITHDRAW)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN);
            }
            String status = switch (action) {
                case ACCEPT -> "ACCEPTED";
                case REJECT -> "REJECTED";
                case WITHDRAW -> "WITHDRAWN";
                case COUNTER -> "COUNTERED";
                default -> throw new IllegalStateException();
            };
            var amount = action == COUNTER ? input.amount() : current.amount();
            long proposer = action == COUNTER ? user : current.proposer();
            var at = chats.nextTime(conversation);
            offers.change(current.id(),status,amount,proposer,at);
            offers.record(current.id(),user,current.version()+2,status,amount,note,at);
            notifications.offer(pair.other(user), conversation, current.id(), current.version()+2, status);
        }
        access.notifyParticipants(pair,null);
        return true;
    }
}
