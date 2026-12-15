package backend.chat.dto.response;

import backend.offer.dto.response.OfferResponse;
import java.util.List;

public record ThreadResponse(ConversationResponse conversation, List<ActivityResponse> events,
                             boolean more, OfferResponse offer) {}
