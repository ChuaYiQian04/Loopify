package backend.database;

import backend.BackendApplication;
import backend.auth.dto.request.RegisterRequest;
import backend.auth.service.AuthService;
import jakarta.validation.Validator;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;

public final class CreateAdmin {
    public static void main(String[] args) {
        try (var app = new SpringApplicationBuilder(BackendApplication.class)
                .web(WebApplicationType.NONE).run()) {
            var env = app.getEnvironment();
            var input = new RegisterRequest(env.getProperty("ADMIN_EMAIL"),
                    env.getProperty("ADMIN_PASSWORD"), "Administrator");
            if (!app.getBean(Validator.class).validate(input).isEmpty()) {
                throw new IllegalArgumentException("Set ADMIN_EMAIL and ADMIN_PASSWORD (12 to 72 characters) in local configuration.");
            }
            app.getBean(AuthService.class).createAdmin(input);
            System.out.println("Administrator created. Remove ADMIN_EMAIL and ADMIN_PASSWORD from local configuration.");
        }
    }
}
