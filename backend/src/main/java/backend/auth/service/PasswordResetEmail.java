package backend.auth.service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

@Component
class PasswordResetEmail {
    private final String template;
    private final ClassPathResource logo = new ClassPathResource("mail/loopify.png");

    PasswordResetEmail() throws IOException {
        template = new ClassPathResource("mail/password-reset.html").getContentAsString(StandardCharsets.UTF_8);
    }

    void compose(MimeMessage message, String from, String recipient, String url) throws MessagingException, IOException {
        var email = new MimeMessageHelper(message, MimeMessageHelper.MULTIPART_MODE_RELATED, "UTF-8");
        email.setFrom(from, "Loopify");
        email.setTo(recipient);
        email.setSubject("Reset your Loopify password");
        String text = """
                We received a request to reset your Loopify password.
                Use this link to choose a new password. It works once and expires in 15 minutes.

                %s

                Didn't request this? You can ignore this email. Your password will stay the same.

                Loopify
                """.formatted(url);
        email.setText(text, template.replace("{{resetUrl}}", HtmlUtils.htmlEscape(url)));
        email.addInline("loopify-logo", logo, "image/png");
    }
}
