package backend.auth.dto.request;

import jakarta.validation.constraints.*;

public record DeleteAccountRequest(@NotNull @Pattern(regexp = "DELETE") String confirmation,
                                   @Size(max = 72) String password, @Size(max = 8192) String credential) {}
