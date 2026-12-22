-- Match the explicit update rule used by the other foreign keys without changing applied V4.
ALTER TABLE password_resets
    DROP FOREIGN KEY fk_reset_user,
    ADD CONSTRAINT fk_password_resets_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE ON UPDATE RESTRICT;
