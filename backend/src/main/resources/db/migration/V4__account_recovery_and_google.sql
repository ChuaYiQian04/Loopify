ALTER TABLE users
    ADD COLUMN google_subject VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NULL,
    ADD CONSTRAINT uq_users_google_subject UNIQUE (google_subject);

-- One outstanding link per account. The emailed secret is never stored.
CREATE TABLE password_resets (
    user_id BIGINT NOT NULL PRIMARY KEY,
    token_hash BINARY(32) NOT NULL UNIQUE,
    requested_at DATETIME(6) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
