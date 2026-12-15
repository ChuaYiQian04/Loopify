package backend.listing.service;

import backend.common.media.PhotoStorage;
import backend.common.exception.InvalidFieldException;
import backend.listing.dto.request.ListingRequest;
import backend.listing.dto.response.OwnedListingResponse;
import backend.listing.repository.ListingRepository;
import backend.marketplace.repository.MarketplaceRepository;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@Service
public class ListingService {
    private final ListingRepository listings;
    private final MarketplaceRepository marketplace;
    private final PhotoStorage photos;

    public ListingService(ListingRepository listings, MarketplaceRepository marketplace, PhotoStorage photos) {
        this.listings = listings;
        this.marketplace = marketplace;
        this.photos = photos;
    }

    public List<OwnedListingResponse> mine(long user) {
        return listings.mine(user, null);
    }

    private OwnedListingResponse editable(long user, long id, long version) {
        var item = listings.mine(user, id).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (item.version() != version || !Set.of("ACTIVE","INACTIVE","DRAFT").contains(item.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        return item;
    }

    @Transactional
    public long save(long user, Long id, ListingRequest input, List<MultipartFile> uploads) {
        var previous = id == null ? null : editable(user, id, input.version());
        boolean draft = previous == null || previous.status().equals("DRAFT");
        if (draft && input.status().equals("INACTIVE") || !draft && input.status().equals("DRAFT")) {
            throw new InvalidFieldException("status", "Invalid listing status change.");
        }
        if (previous != null && !draft && previous.categoryId() != input.categoryId()) {
            throw new InvalidFieldException("categoryId", "Published listings cannot change category.");
        }
        if (previous != null && previous.hidden() && input.status().equals("ACTIVE")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        if (!input.courier() && !input.pickup()) {
            throw new InvalidFieldException("pickup", "Select courier delivery or self-pickup.");
        }
        if (!listings.activeCategory(input.categoryId()) && (draft || input.status().equals("ACTIVE"))) {
            throw new InvalidFieldException("categoryId", "Choose an active category.");
        }
        var old = previous == null ? List.<String>of() : previous.images();
        var kept = input.retained();
        int count = kept.size() + uploads.size();
        if (!old.containsAll(kept) || new HashSet<>(kept).size() != kept.size() || count > 6
                || (count == 0 && input.status().equals("ACTIVE"))) {
            throw new InvalidFieldException("photos", "Use up to six photos. Publishing requires a cover photo.");
        }
        var images = photos.replace(old, kept, uploads);
        long listing = listings.store(user, id, input);
        if (!images.equals(old)) listings.replaceImages(listing, images);
        return listing;
    }

    @Transactional
    public void remove(long user, long id, long version) {
        editable(user, id, version);
        listings.remove(user, id);
    }

    public List<String> gallery(long id) {
        return marketplace.photos(id);
    }

    public Resource photo(Long user, String key) {
        if (!(user != null && listings.ownsPhoto(user, key)) && !marketplace.publicPhoto(key)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return photos.read(key);
    }
}
