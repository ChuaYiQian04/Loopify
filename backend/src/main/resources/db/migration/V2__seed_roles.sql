-- Permission definitions only. Administrators are assigned explicitly in a later phase.
INSERT INTO roles (code, description) VALUES
    ('USER', 'Standard marketplace account with buyer and seller capabilities'),
    ('ADMIN', 'Marketplace administration and moderation permissions');
