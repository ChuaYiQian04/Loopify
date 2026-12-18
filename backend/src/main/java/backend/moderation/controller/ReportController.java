package backend.moderation.controller;

import backend.moderation.dto.request.DecisionRequest;
import backend.moderation.dto.request.ReportRequest;
import backend.moderation.dto.response.ReportResponse;
import backend.moderation.service.ReportService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ReportController {
    private final ReportService reports;

    @PostMapping("/reports")
    @ResponseStatus(HttpStatus.CREATED)
    public void submit(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ReportRequest input) {
        reports.submit(Long.parseLong(jwt.getSubject()), input);
    }

    @GetMapping("/reports")
    public List<ReportResponse> mine(@AuthenticationPrincipal Jwt jwt) {
        return reports.list(Long.parseLong(jwt.getSubject()), false);
    }

    @GetMapping("/admin/reports")
    public List<ReportResponse> queue(@AuthenticationPrincipal Jwt jwt) {
        return reports.list(Long.parseLong(jwt.getSubject()), true);
    }

    @PostMapping("/admin/reports/{id}/decision")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void decide(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                       @Valid @RequestBody DecisionRequest input) {
        reports.decide(Long.parseLong(jwt.getSubject()), id, input);
    }
}
