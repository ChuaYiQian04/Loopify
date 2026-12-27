-- Before V6 every Google identity had an unusable random password placeholder.
ALTER TABLE users
    MODIFY password_hash VARCHAR(255) NULL,
    ADD CONSTRAINT ck_users_login_method CHECK (password_hash IS NOT NULL OR google_subject IS NOT NULL);

UPDATE users SET password_hash = NULL WHERE google_subject IS NOT NULL;
