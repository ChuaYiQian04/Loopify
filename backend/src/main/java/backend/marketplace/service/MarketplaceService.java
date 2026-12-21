package backend.marketplace.service;

import backend.marketplace.dto.request.ListingSearchRequest;
import backend.marketplace.dto.response.CatalogueResponse;
import backend.marketplace.repository.MarketplaceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class MarketplaceService {
    private static final int PAGE_SIZE = 12;
    private final MarketplaceRepository repository;

    public MarketplaceService(MarketplaceRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public CatalogueResponse browse(Long viewer, ListingSearchRequest search) {
        var filters = repository.filters();
        var categories = repository.categories();
        long saved = viewer == null ? 0 : repository.countFavourites(viewer);
        var page = repository.findListings(viewer, search, PAGE_SIZE);
        return new CatalogueResponse(page.items(), page.total(), page.page(), page.pages(),
                saved, categories, filters.cities(), filters.conditions(),
                search.seller() == null ? null : repository.seller(search.seller()));
    }

    @Transactional
    public void save(long viewer, long id) {
        requireAvailable(id);
        repository.addFavourite(viewer, id);
    }

    @Transactional
    public void remove(long viewer, long id) {
        repository.removeFavourite(viewer, id);
    }

    @Transactional
    public void view(long viewer, long id) {
        requireAvailable(id);
        repository.recordView(viewer, id);
    }

    private void requireAvailable(long id) {
        if (!repository.lockVisibleListing(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }
}
