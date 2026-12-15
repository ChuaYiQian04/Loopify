package backend.chat.service;

import backend.chat.repository.ChatRepository;
import backend.chat.repository.ChatRepository.Participants;
import backend.marketplace.repository.MarketplaceRepository;
import backend.websocket.InboxUpdate;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class ChatAccess {
    private final ChatRepository chats;
    private final MarketplaceRepository marketplace;
    private final ApplicationEventPublisher events;

    public Participants participant(long user, long id) {
        var pair = chats.participants(id);
        if (pair == null || (pair.buyer() != user && pair.seller() != user)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return pair;
    }

    public void lockUsers(long a, long b, boolean requireActive) {
        if (a == b) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        boolean first = chats.lockUser(Math.min(a,b));
        boolean second = chats.lockUser(Math.max(a,b));
        if (requireActive && (!first || !second)) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }

    public void lockForInteraction(long buyer, long seller, long listing, boolean requireAvailable) {
        lockUsers(buyer,seller,true);
        chats.lockListing(listing);
        if (chats.blocked(buyer,seller)) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (requireAvailable && !marketplace.lockVisibleListing(listing)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
    }

    public void notifyParticipants(Participants pair, String body) {
        events.publishEvent(new InboxUpdate(pair.buyer(),pair.seller(),pair.id(),body));
    }
}
