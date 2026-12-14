-- Starter taxonomy only. Preserve any categories already created locally.
INSERT INTO categories (name, slug, sort_order) VALUES
    ('Electronics', 'electronics', 10),
    ('Fashion', 'fashion', 20),
    ('Home & living', 'home-living', 30),
    ('Books', 'books', 40),
    ('Sports & outdoors', 'sports-outdoors', 50),
    ('Hobbies', 'hobbies', 60)
ON DUPLICATE KEY UPDATE slug = categories.slug;

INSERT INTO categories (parent_id, name, slug, sort_order)
SELECT c.id, s.label, s.code, s.position FROM categories c
JOIN (
    SELECT 'electronics' parent_slug, 'Phones' label, 'phones' code, 10 position
    UNION ALL SELECT 'electronics', 'Computers', 'computers', 20
    UNION ALL SELECT 'fashion', 'Clothing', 'clothing', 10
    UNION ALL SELECT 'fashion', 'Shoes', 'shoes', 20
    UNION ALL SELECT 'home-living', 'Furniture', 'furniture', 10
    UNION ALL SELECT 'home-living', 'Appliances', 'appliances', 20
) s ON c.slug = s.parent_slug
ON DUPLICATE KEY UPDATE slug = categories.slug;
