package backend.category.controller;

import backend.category.dto.request.CategoryRequest;
import backend.category.dto.response.CategoryResponse;
import backend.category.service.CategoryService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api")
public class CategoryController {
    private final CategoryService service;

    public CategoryController(CategoryService service) {
        this.service = service;
    }

    @GetMapping("/categories")
    public List<CategoryResponse> available() {
        return service.list(false);
    }

    @GetMapping("/admin/categories")
    public List<CategoryResponse> all() {
        return service.list(true);
    }

    @PostMapping("/admin/categories")
    @ResponseStatus(HttpStatus.CREATED)
    public void create(@Valid @RequestBody CategoryRequest input) {
        service.save(null, input);
    }

    @PutMapping("/admin/categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void update(@PathVariable long id, @Valid @RequestBody CategoryRequest input) {
        service.save(id, input);
    }
}
