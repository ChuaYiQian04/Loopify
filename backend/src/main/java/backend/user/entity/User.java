package backend.user.entity;

import backend.user.enums.AccountStatus;
import lombok.Getter;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Getter
@Entity
@Table(name = "users")
public class User {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String email;
    @com.fasterxml.jackson.annotation.JsonIgnore
    private String passwordHash;
    @com.fasterxml.jackson.annotation.JsonIgnore
    private String googleSubject;
    private String displayName;
    private String phone;
    private String avatarUrl;
    @Column(columnDefinition = "TEXT")
    private String bio;
    @Column(insertable = false)
    private LocalDateTime updatedAt;
    @Enumerated(EnumType.STRING)
    @org.hibernate.annotations.JdbcTypeCode(java.sql.Types.VARCHAR)
    private AccountStatus accountStatus = AccountStatus.ACTIVE;
    private LocalDateTime deletedAt;
    @Version private long version;

    protected User() {}

    public User(String email, String passwordHash, String displayName) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.displayName = displayName;
    }

    public static User google(String email, String name, String subject) {
        var user = new User(email, null, name);
        user.googleSubject = subject;
        return user;
    }

    public void updateGoogleSubject(String subject) {
        googleSubject = subject;
        updatedAt = LocalDateTime.now(java.time.ZoneOffset.UTC);
    }

    public void replacePassword(String hash) {
        passwordHash = hash;
        updatedAt = LocalDateTime.now(java.time.ZoneOffset.UTC);
    }

    public void updateProfile(String displayName, String phone, String bio, String avatarUrl) {
        this.displayName = displayName;
        this.phone = phone;
        this.bio = bio;
        this.avatarUrl = avatarUrl;
        this.updatedAt = LocalDateTime.now(java.time.ZoneOffset.UTC);
    }

    // Keep the surrogate key for order history, reviews and moderation records.
    public void closeAccount(String unusableHash) {
        updateProfile("Deleted member", null, null, null);
        email = java.util.UUID.randomUUID() + "@deleted.invalid";
        passwordHash = unusableHash;
        googleSubject = null;
        accountStatus = AccountStatus.DEACTIVATED;
        deletedAt = updatedAt;
    }

    public boolean active() {
        return accountStatus == AccountStatus.ACTIVE && deletedAt == null;
    }
}
