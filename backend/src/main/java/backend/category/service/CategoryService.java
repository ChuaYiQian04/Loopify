package backend.category.service;

import backend.admin.repository.AuditRepository;
import lombok.RequiredArgsConstructor;
import backend.notification.service.NotificationWriter;
import backend.category.dto.request.CategoryRequest;
import backend.category.dto.response.CategoryResponse;
import backend.category.repository.CategoryRepository;
import backend.common.exception.InvalidFieldException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CategoryService {
    private final NotificationWriter notifications;
    private final CategoryRepository repository;

    private final AuditRepository audit;

    public List<CategoryResponse> list(boolean admin) {
        return repository.list(admin);
    }

    @Transactional
    public void save(long actor, Long id, CategoryRequest input) {
        repository.lockTree();
        var all = list(true);
        String name = input.name().strip();
        if (repository.duplicate(name, input.parentId(), id)) {
            throw new InvalidFieldException("name", "This category name already exists under this parent.");
        }
        if (id == null) {
            if (input.parentId() != null && all.stream().noneMatch(c -> c.id() == input.parentId() && c.parentId() == null)) {
                throw new InvalidFieldException("parentId", "Choose a top-level category.");
            }
            String base = name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
            String slug = base;
            if (base.isEmpty() || all.stream().anyMatch(c -> c.slug().equals(base))) {
                slug = (slug.isEmpty() ? "category" : slug) + "-" + UUID.randomUUID().toString().substring(0, 8);
            }
            long created = repository.create(name, slug, input.parentId(), input.active());
            audit.record(actor,"CREATE","CATEGORY",created,null);
        } else {
            var current = all.stream().filter(c -> c.id() == id).findFirst()
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
            if (!Objects.equals(current.parentId(), input.parentId())) {
                throw new InvalidFieldException("parentId", "The parent cannot be changed.");
            }
            if (repository.update(id, name, input.active(), input.version()) == 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT);
            }
            audit.record(actor,current.active()==input.active() ? "UPDATE" : input.active() ? "ENABLE" : "DISABLE","CATEGORY",id,null);
            boolean parentActive = current.parentId() == null || all.stream()
                    .anyMatch(c -> c.id() == current.parentId() && c.available());
            if (parentActive && current.active() != input.active()) {
                for (long seller : repository.affectedSellers(id))
                    notifications.category(seller, id, current.version()+1, name, input.active());
            }
        }
    }
}
