package backend.purchase.service;

import backend.notification.service.NotificationWriter;
import backend.notification.service.NotificationWriter.OrderEvent;
import backend.chat.repository.ChatRepository;
import backend.chat.service.ChatAccess;
import backend.common.exception.InvalidFieldException;
import backend.offer.repository.OfferRepository;
import backend.purchase.dto.request.CheckoutRequest;
import backend.purchase.dto.request.CheckoutRequest.*;
import backend.purchase.dto.response.*;
import backend.purchase.repository.*;
import backend.user.dto.response.AddressResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.security.*;
import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
@Transactional(isolation = Isolation.READ_COMMITTED)
public class PurchaseService {
    private final NotificationWriter notifications;
    private final CartRepository cart;
    private final OrderRepository orders;
    private final ChatRepository chats;
    private final ChatAccess access;
    private final OfferRepository offers;
    private final ObjectMapper json;

    public List<CartItem> cart(long buyer) {
        return cart.list(buyer, offers.now());
    }

    public void add(long buyer, long listing) {
        Long seller = chats.seller(listing);
        if (seller == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        access.lockForInteraction(buyer, seller, listing, true);
        cart.add(buyer, listing);
    }

    public void remove(long buyer, long listing) {
        chats.lockUser(buyer);
        cart.remove(buyer, listing);
    }

    @Transactional(isolation = Isolation.REPEATABLE_READ, readOnly = true)
    public List<OrderResponse> orders(long buyer) {
        return orders.list(buyer, null);
    }

    public void release(long id, Long buyer) {
        if (!orders.release(id, buyer) && buyer != null) throw new ResponseStatusException(HttpStatus.CONFLICT);
    }

    private byte[] fingerprint(Collection<Line> lines, Collection<Delivery> deliveries) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(json.writeValueAsBytes(List.of(lines, deliveries)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    public List<OrderResponse> checkout(long buyer, CheckoutRequest input) {
        var lines = new TreeMap<Long, Line>();
        var deliveries = new TreeMap<Long, Delivery>();
        for (Line line : input.items()) {
            var normalized = new Line(line.listingId(),line.version(),line.price().setScale(2),line.offerId());
            if (lines.put(line.listingId(), normalized) != null)
                throw new InvalidFieldException("items", "Select each item once.");
        }
        for (Delivery d : input.deliveries()) {
            if (deliveries.put(d.sellerId(), d) != null)
                throw new InvalidFieldException("delivery", "Choose one method per seller.");
        }
        var hash = fingerprint(lines.values(), deliveries.values());
        var sellers = new TreeSet<Long>();
        for (long id : lines.keySet()) {
            Long seller = chats.seller(id);
            if (seller == null || seller == buyer) throw new ResponseStatusException(HttpStatus.CONFLICT);
            sellers.add(seller);
        }
        // The buyer lock serializes simultaneous retries, even with different seller sets.
        var participants = new TreeSet<>(sellers);
        participants.add(buyer);
        boolean active = true;
        for (long user : participants) active &= chats.lockUser(user);
        byte[] previous = orders.fingerprint(buyer, input.key());
        if (previous != null) {
            if (!Arrays.equals(previous, hash)) throw new ResponseStatusException(HttpStatus.CONFLICT);
            return orders.list(buyer, input.key());
        }
        if (!active || !sellers.equals(deliveries.keySet())) throw new ResponseStatusException(HttpStatus.CONFLICT);
        for (long id : lines.keySet()) chats.lockListing(id);
        for (long id : lines.keySet()) cart.lockCategoryPath(id);
        var addresses = new HashMap<Long,AddressResponse>();
        for (Delivery d : deliveries.values()) {
            if (d.method() == Method.COURIER) {
                if (d.addressId() == null || d.pickupLocation() != null)
                    throw new InvalidFieldException("delivery", "Choose a saved delivery address.");
                var address = orders.address(buyer, d.addressId());
                if (address == null || !address.updatedAt().equals(d.addressUpdatedAt()))
                    throw new ResponseStatusException(HttpStatus.CONFLICT);
                addresses.put(d.sellerId(), address);
            } else if (d.addressId() != null || d.addressUpdatedAt() != null ||
                    d.pickupLocation() == null || d.pickupLocation().isBlank()) {
                throw new InvalidFieldException("pickup", "Enter the pickup location agreed with the seller.");
            }
        }
        var now = offers.now();
        var groups = new TreeMap<Long,List<CartItem>>();
        var selected = new HashSet<Long>();
        for (var item : cart.list(buyer, now)) {
            var line = lines.get(item.listingId());
            if (line == null) continue;
            if (!selected.add(item.listingId()) || !item.available() || item.image() == null ||
                    item.version() != line.version() || item.price().compareTo(line.price()) != 0 ||
                    !Objects.equals(item.offerId(),line.offerId())) {
                throw new CheckoutConflict(item.listingId());
            }
            var delivery = deliveries.get(item.sellerId());
            if (delivery.method() == Method.COURIER ? !item.courier() : !item.pickup())
                throw new InvalidFieldException("delivery", "Selected items need a shared delivery method.");
            groups.computeIfAbsent(item.sellerId(), id -> new ArrayList<>()).add(item);
        }
        for (long id : lines.keySet()) if (!selected.contains(id)) throw new CheckoutConflict(id);
        for (var group : groups.entrySet()) {
            var d = deliveries.get(group.getKey());
            var items = group.getValue();
            BigDecimal subtotal = BigDecimal.ZERO;
            BigDecimal shipping = BigDecimal.ZERO;
            for (CartItem item : items) {
                subtotal = subtotal.add(item.price());
                if (d.method() == Method.COURIER) shipping = shipping.max(item.courierFee());
            }
            if (subtotal.add(shipping).precision() > 12)
                throw new InvalidFieldException("total", "Select fewer items from this seller.");
            long order = orders.create(buyer, input.key(), hash, d, addresses.get(group.getKey()), subtotal, shipping, now);
            notifications.order(buyer, order, false, OrderEvent.PLACED);
            for (CartItem item : items) {
                if (item.offerId() != null) consume(buyer, item);
                orders.reserve(order, item, now);
                cart.remove(buyer, item.listingId());
            }
        }
        return orders.list(buyer, input.key());
    }

    private void consume(long buyer, CartItem item) {
        long id = chats.open(item.listingId(), buyer);
        var pair = chats.participants(id);
        var offer = offers.current(pair, true);
        if (offer == null || offer.id() != item.offerId() || !"ACCEPTED".equals(offer.status()))
            throw new CheckoutConflict(item.listingId());
        LocalDateTime at = chats.nextTime(id);
        offers.change(offer.id(),"CONSUMED",item.price(),offer.proposer(),at);
        offers.record(offer.id(), buyer, offer.version()+2,"CONSUMED",item.price(),null,at);
        notifications.offer(pair.seller(), id, offer.id(), offer.version()+2, "CONSUMED");
        access.notifyParticipants(pair, null);
    }
}
