package backend.common.exception;

import backend.common.dto.ApiErrorResponse;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import org.springframework.web.server.ResponseStatusException;

import java.sql.SQLException;
import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {
    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<ApiErrorResponse> status(ResponseStatusException ex) {
        int code = ex.getStatusCode().value();
        return ResponseEntity.status(code).body(new ApiErrorResponse(code, "REQUEST_FAILED",
                code == 404 ? "Resource unavailable." : "The request could not be completed."));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ApiErrorResponse> validation(MethodArgumentNotValidException ex) {
        Map<String, String> errors = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(error ->
                errors.putIfAbsent(error.getField(), error.getDefaultMessage()));
        return invalidFields(errors);
    }

    @ExceptionHandler(InvalidFieldException.class)
    ResponseEntity<ApiErrorResponse> invalidField(InvalidFieldException ex) {
        return invalidFields(Map.of(ex.field(), ex.getMessage()));
    }

    private ResponseEntity<ApiErrorResponse> invalidFields(Map<String, String> errors) {
        return ResponseEntity.badRequest().body(
                new ApiErrorResponse(400, "VALIDATION_FAILED", "Please check your input.", errors));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ApiErrorResponse> malformed() {
        return ResponseEntity.badRequest().body(
                new ApiErrorResponse(400, "INVALID_REQUEST", "Provide a valid JSON request body."));
    }

    @ExceptionHandler(UnauthorizedException.class)
    ResponseEntity<ApiErrorResponse> unauthorized() {
        return ResponseEntity.status(401).body(ApiErrorResponse.unauthorized());
    }

    @ExceptionHandler(DuplicateEmailException.class)
    ResponseEntity<ApiErrorResponse> duplicate() {
        return ResponseEntity.status(409).body(
                new ApiErrorResponse(409, "EMAIL_UNAVAILABLE", "This email is unavailable."));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<ApiErrorResponse> conflict(DataIntegrityViolationException ex) {
        // Concurrent signups can pass the initial lookup before either insert commits.
        if (ex.getMostSpecificCause() instanceof SQLException sql && sql.getErrorCode() == 1062
                && sql.getMessage() != null && sql.getMessage().contains("uq_users_email")) {
            return duplicate();
        }
        return ResponseEntity.status(409).body(
                new ApiErrorResponse(409, "DATA_CONFLICT", "The request conflicts with existing data."));
    }
}
