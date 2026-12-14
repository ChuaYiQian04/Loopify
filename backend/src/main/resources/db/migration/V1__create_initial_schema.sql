-- Loopify initial schema. MySQL 8.0.16+ / InnoDB / utf8mb4.
-- Cross-table workflow rules belong in transactional services. No user accounts are seeded.

ALTER DATABASE CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

CREATE TABLE `roles` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(32) COLLATE utf8mb4_0900_as_cs NOT NULL,
  `description` VARCHAR(255) NOT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_roles_code` UNIQUE (`code`),
  CONSTRAINT `ck_roles_code` CHECK (code IN ('USER', 'ADMIN'))
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `users` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(254) COLLATE utf8mb4_0900_as_ci NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `display_name` VARCHAR(80) NOT NULL,
  `phone` VARCHAR(32) NULL DEFAULT NULL,
  `avatar_url` VARCHAR(1024) NULL DEFAULT NULL,
  `bio` TEXT NULL DEFAULT NULL,
  `account_status` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'ACTIVE',
  `deleted_at` DATETIME(6) NULL DEFAULT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `version` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_users_email` UNIQUE (`email`),
  INDEX `ix_users_account_status_created_at` (`account_status`, `created_at`),
  CONSTRAINT `ck_users_deactivation` CHECK (deleted_at IS NULL OR account_status = 'DEACTIVATED'),
  CONSTRAINT `ck_users_account_status` CHECK (`account_status` IN ('ACTIVE', 'SUSPENDED', 'DEACTIVATED')),
  CONSTRAINT `ck_users_version` CHECK (version >= 0)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `user_roles` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `role_id` BIGINT NOT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_user_roles_user_id_role_id` UNIQUE (`user_id`, `role_id`),
  INDEX `ix_user_roles_role_id_user_id` (`role_id`, `user_id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `addresses` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `label` VARCHAR(40) NOT NULL,
  `recipient_name` VARCHAR(100) NOT NULL,
  `phone` VARCHAR(32) NOT NULL,
  `line1` VARCHAR(255) NOT NULL,
  `line2` VARCHAR(255) NULL DEFAULT NULL,
  `city` VARCHAR(100) NOT NULL,
  `state_region` VARCHAR(100) NOT NULL,
  `postal_code` VARCHAR(20) NOT NULL,
  `country_code` CHAR(2) NOT NULL DEFAULT 'MY',
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  INDEX `ix_addresses_user_id` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `refresh_tokens` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `token_hash` BINARY(32) NOT NULL,
  `family_id` BINARY(16) NOT NULL,
  `expires_at` DATETIME(6) NOT NULL,
  `revoked_at` DATETIME(6) NULL DEFAULT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_refresh_tokens_token_hash` UNIQUE (`token_hash`),
  INDEX `ix_refresh_tokens_user_id_revoked_at` (`user_id`, `revoked_at`),
  INDEX `ix_refresh_tokens_family_id` (`family_id`),
  INDEX `ix_refresh_tokens_expires_at` (`expires_at`),
  CONSTRAINT `ck_refresh_tokens_expiry` CHECK (expires_at > created_at)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `categories` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `parent_id` BIGINT NULL DEFAULT NULL,
  `name` VARCHAR(100) NOT NULL,
  `slug` VARCHAR(120) COLLATE utf8mb4_0900_as_cs NOT NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT 1,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `version` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_categories_slug` UNIQUE (`slug`),
  INDEX `ix_categories_parent_id_is_active_sort_order` (`parent_id`, `is_active`, `sort_order`),
  CONSTRAINT `ck_categories_sort_order` CHECK (sort_order >= 0),
  CONSTRAINT `ck_categories_is_active` CHECK (`is_active` IN (0, 1)),
  CONSTRAINT `ck_categories_version` CHECK (version >= 0)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `listings` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `seller_id` BIGINT NOT NULL,
  `category_id` BIGINT NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `description` TEXT NOT NULL,
  `item_condition` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL,
  `price` DECIMAL(12,2) NOT NULL,
  `currency` CHAR(3) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'MYR',
  `city` VARCHAR(100) NOT NULL,
  `state_region` VARCHAR(100) NOT NULL,
  `listing_status` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'DRAFT',
  `moderation_status` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'VISIBLE',
  `allows_courier` BOOLEAN NOT NULL DEFAULT 1,
  `allows_pickup` BOOLEAN NOT NULL DEFAULT 1,
  `courier_fee` DECIMAL(12,2) NOT NULL,
  `reserved_order_id` BIGINT NULL DEFAULT NULL,
  `reservation_expires_at` DATETIME(6) NULL DEFAULT NULL,
  `view_count` BIGINT NOT NULL DEFAULT 0,
  `sold_at` DATETIME(6) NULL DEFAULT NULL,
  `deleted_at` DATETIME(6) NULL DEFAULT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `version` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  INDEX `ix_listings_seller_id_listing_status_created_at_id` (`seller_id`, `listing_status`, `created_at`, `id`),
  INDEX `ix_listings_category_id_listing_status_moderation_statu_4b58c0ff` (`category_id`, `listing_status`, `moderation_status`, `created_at`, `id`),
  INDEX `ix_listings_listing_status_moderation_status_price_id` (`listing_status`, `moderation_status`, `price`, `id`),
  INDEX `ix_listings_listing_status_moderation_status_created_at_id` (`listing_status`, `moderation_status`, `created_at`, `id`),
  INDEX `ix_listings_reservation_expires_at` (`reservation_expires_at`),
  INDEX `ix_listings_reserved_order_id` (`reserved_order_id`),
  CONSTRAINT `ck_listings_price` CHECK (price > 0),
  CONSTRAINT `ck_listings_courier_fee` CHECK (courier_fee >= 0),
  CONSTRAINT `ck_listings_views` CHECK (view_count >= 0),
  CONSTRAINT `ck_listings_currency` CHECK (currency = 'MYR'),
  CONSTRAINT `ck_listings_fulfilment` CHECK (allows_courier = 1 OR allows_pickup = 1),
  CONSTRAINT `ck_listings_reservation` CHECK ((listing_status = 'RESERVED' AND reserved_order_id IS NOT NULL AND reservation_expires_at IS NOT NULL) OR (listing_status <> 'RESERVED' AND reserved_order_id IS NULL AND reservation_expires_at IS NULL)),
  CONSTRAINT `ck_listings_sold_timestamp` CHECK ((listing_status = 'SOLD' AND sold_at IS NOT NULL) OR (listing_status <> 'SOLD' AND sold_at IS NULL)),
  CONSTRAINT `ck_listings_item_condition` CHECK (`item_condition` IN ('BRAND_NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'POOR')),
  CONSTRAINT `ck_listings_listing_status` CHECK (`listing_status` IN ('DRAFT', 'ACTIVE', 'INACTIVE', 'RESERVED', 'SOLD', 'REMOVED')),
  CONSTRAINT `ck_listings_moderation_status` CHECK (`moderation_status` IN ('VISIBLE', 'HIDDEN')),
  CONSTRAINT `ck_listings_allows_courier` CHECK (`allows_courier` IN (0, 1)),
  CONSTRAINT `ck_listings_allows_pickup` CHECK (`allows_pickup` IN (0, 1)),
  CONSTRAINT `ck_listings_version` CHECK (version >= 0)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `listing_images` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `listing_id` BIGINT NOT NULL,
  `storage_key` VARCHAR(512) COLLATE utf8mb4_0900_as_cs NOT NULL,
  `position` INT NOT NULL,
  `alt_text` VARCHAR(255) NULL DEFAULT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_listing_images_listing_id_position` UNIQUE (`listing_id`, `position`),
  CONSTRAINT `ck_listing_images_position` CHECK (position >= 0)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `favourites` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `listing_id` BIGINT NOT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_favourites_user_id_listing_id` UNIQUE (`user_id`, `listing_id`),
  INDEX `ix_favourites_user_id_created_at_id` (`user_id`, `created_at`, `id`),
  INDEX `ix_favourites_listing_id` (`listing_id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `listing_views` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `listing_id` BIGINT NOT NULL,
  `last_viewed_at` DATETIME(6) NOT NULL,
  `view_count` INT NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_listing_views_user_id_listing_id` UNIQUE (`user_id`, `listing_id`),
  INDEX `ix_listing_views_user_id_last_viewed_at_id` (`user_id`, `last_viewed_at`, `id`),
  INDEX `ix_listing_views_listing_id` (`listing_id`),
  CONSTRAINT `ck_listing_views_views` CHECK (view_count > 0)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `offers` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `listing_id` BIGINT NOT NULL,
  `buyer_id` BIGINT NOT NULL,
  `current_amount` DECIMAL(12,2) NOT NULL,
  `proposed_by_id` BIGINT NOT NULL,
  `offer_status` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'PENDING',
  `expires_at` DATETIME(6) NOT NULL,
  `accepted_at` DATETIME(6) NULL DEFAULT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `version` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  INDEX `ix_offers_buyer_id_offer_status_updated_at` (`buyer_id`, `offer_status`, `updated_at`),
  INDEX `ix_offers_listing_id_buyer_id_offer_status` (`listing_id`, `buyer_id`, `offer_status`),
  INDEX `ix_offers_offer_status_expires_at` (`offer_status`, `expires_at`),
  INDEX `ix_offers_proposed_by_id` (`proposed_by_id`),
  CONSTRAINT `ck_offers_amount` CHECK (current_amount > 0),
  CONSTRAINT `ck_offers_acceptance` CHECK (offer_status NOT IN ('ACCEPTED', 'CONSUMED') OR accepted_at IS NOT NULL),
  CONSTRAINT `ck_offers_offer_status` CHECK (`offer_status` IN ('PENDING', 'COUNTERED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'EXPIRED', 'CONSUMED')),
  CONSTRAINT `ck_offers_version` CHECK (version >= 0)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `offer_history` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `offer_id` BIGINT NOT NULL,
  `actor_id` BIGINT NULL DEFAULT NULL,
  `sequence_no` INT NOT NULL,
  `event_type` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL,
  `amount` DECIMAL(12,2) NOT NULL,
  `note` VARCHAR(500) NULL DEFAULT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_offer_history_offer_id_sequence_no` UNIQUE (`offer_id`, `sequence_no`),
  INDEX `ix_offer_history_actor_id` (`actor_id`),
  CONSTRAINT `ck_offer_history_amount` CHECK (amount > 0),
  CONSTRAINT `ck_offer_history_sequence` CHECK (sequence_no > 0),
  CONSTRAINT `ck_offer_history_event_type` CHECK (`event_type` IN ('PROPOSED', 'COUNTERED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'EXPIRED', 'CONSUMED'))
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `carts` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `version` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_carts_user_id` UNIQUE (`user_id`),
  CONSTRAINT `ck_carts_version` CHECK (version >= 0)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `cart_items` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `cart_id` BIGINT NOT NULL,
  `listing_id` BIGINT NOT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_cart_items_cart_id_listing_id` UNIQUE (`cart_id`, `listing_id`),
  INDEX `ix_cart_items_listing_id` (`listing_id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `orders` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `checkout_key` BINARY(16) NOT NULL,
  `checkout_fingerprint` BINARY(32) NOT NULL,
  `buyer_id` BIGINT NOT NULL,
  `seller_id` BIGINT NOT NULL,
  `buyer_name_snapshot` VARCHAR(100) NOT NULL,
  `seller_name_snapshot` VARCHAR(100) NOT NULL,
  `order_status` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'PENDING_PAYMENT',
  `currency` CHAR(3) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'MYR',
  `subtotal` DECIMAL(12,2) NOT NULL,
  `shipping_fee` DECIMAL(12,2) NOT NULL,
  `total_amount` DECIMAL(12,2) NOT NULL,
  `delivery_method` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL,
  `recipient_name` VARCHAR(100) NULL DEFAULT NULL,
  `recipient_phone` VARCHAR(32) NULL DEFAULT NULL,
  `address_line1` VARCHAR(255) NULL DEFAULT NULL,
  `address_line2` VARCHAR(255) NULL DEFAULT NULL,
  `city` VARCHAR(100) NULL DEFAULT NULL,
  `state_region` VARCHAR(100) NULL DEFAULT NULL,
  `postal_code` VARCHAR(20) NULL DEFAULT NULL,
  `country_code` CHAR(2) NULL DEFAULT NULL,
  `pickup_location` VARCHAR(500) NULL DEFAULT NULL,
  `payment_due_at` DATETIME(6) NOT NULL,
  `paid_at` DATETIME(6) NULL DEFAULT NULL,
  `completed_at` DATETIME(6) NULL DEFAULT NULL,
  `cancelled_at` DATETIME(6) NULL DEFAULT NULL,
  `cancellation_reason` VARCHAR(255) NULL DEFAULT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `version` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_orders_buyer_id_checkout_key_seller_id` UNIQUE (`buyer_id`, `checkout_key`, `seller_id`),
  INDEX `ix_orders_buyer_id_created_at_id` (`buyer_id`, `created_at`, `id`),
  INDEX `ix_orders_seller_id_order_status_created_at_id` (`seller_id`, `order_status`, `created_at`, `id`),
  INDEX `ix_orders_order_status_payment_due_at` (`order_status`, `payment_due_at`),
  CONSTRAINT `ck_orders_participants` CHECK (buyer_id <> seller_id),
  CONSTRAINT `ck_orders_subtotal` CHECK (subtotal > 0),
  CONSTRAINT `ck_orders_shipping` CHECK (shipping_fee >= 0),
  CONSTRAINT `ck_orders_total` CHECK (total_amount = subtotal + shipping_fee),
  CONSTRAINT `ck_orders_currency` CHECK (currency = 'MYR'),
  CONSTRAINT `ck_orders_delivery_snapshot` CHECK ((delivery_method = 'COURIER' AND recipient_name IS NOT NULL AND recipient_phone IS NOT NULL AND address_line1 IS NOT NULL AND city IS NOT NULL AND state_region IS NOT NULL AND postal_code IS NOT NULL AND country_code IS NOT NULL AND pickup_location IS NULL) OR (delivery_method = 'SELF_PICKUP' AND pickup_location IS NOT NULL AND shipping_fee = 0 AND recipient_name IS NULL AND recipient_phone IS NULL AND address_line1 IS NULL AND address_line2 IS NULL AND city IS NULL AND state_region IS NULL AND postal_code IS NULL AND country_code IS NULL)),
  CONSTRAINT `ck_orders_payment_deadline` CHECK (payment_due_at > created_at),
  CONSTRAINT `ck_orders_paid_timestamp` CHECK (order_status NOT IN ('PAID', 'FULFILLING', 'COMPLETED', 'REFUND_PENDING', 'REFUNDED') OR paid_at IS NOT NULL),
  CONSTRAINT `ck_orders_completed_timestamp` CHECK (order_status <> 'COMPLETED' OR completed_at IS NOT NULL),
  CONSTRAINT `ck_orders_cancelled_timestamp` CHECK (order_status NOT IN ('CANCELLED', 'EXPIRED') OR cancelled_at IS NOT NULL),
  CONSTRAINT `ck_orders_order_status` CHECK (`order_status` IN ('PENDING_PAYMENT', 'PAID', 'FULFILLING', 'COMPLETED', 'CANCELLED', 'EXPIRED', 'REFUND_PENDING', 'REFUNDED')),
  CONSTRAINT `ck_orders_delivery_method` CHECK (`delivery_method` IN ('COURIER', 'SELF_PICKUP')),
  CONSTRAINT `ck_orders_version` CHECK (version >= 0)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `order_items` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `order_id` BIGINT NOT NULL,
  `listing_id` BIGINT NOT NULL,
  `offer_id` BIGINT NULL DEFAULT NULL,
  `title_snapshot` VARCHAR(160) NOT NULL,
  `image_key_snapshot` VARCHAR(512) COLLATE utf8mb4_0900_as_cs NOT NULL,
  `condition_snapshot` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL,
  `unit_price` DECIMAL(12,2) NOT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_order_items_order_id_listing_id` UNIQUE (`order_id`, `listing_id`),
  CONSTRAINT `uq_order_items_offer_id` UNIQUE (`offer_id`),
  INDEX `ix_order_items_listing_id` (`listing_id`),
  CONSTRAINT `ck_order_items_price` CHECK (unit_price > 0),
  CONSTRAINT `ck_order_items_condition_snapshot` CHECK (`condition_snapshot` IN ('BRAND_NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'POOR'))
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `payments` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `order_id` BIGINT NOT NULL,
  `attempt_no` INT NOT NULL,
  `payment_reference` VARCHAR(64) COLLATE utf8mb4_0900_as_cs NOT NULL,
  `request_key` BINARY(16) NOT NULL,
  `payment_method` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL,
  `amount` DECIMAL(12,2) NOT NULL,
  `currency` CHAR(3) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'MYR',
  `payment_status` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'INITIATED',
  `successful_order_id` BIGINT GENERATED ALWAYS AS (CASE WHEN payment_status = 'SUCCEEDED' THEN order_id ELSE NULL END) STORED,
  `refund_status` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'NONE',
  `processed_at` DATETIME(6) NULL DEFAULT NULL,
  `refunded_at` DATETIME(6) NULL DEFAULT NULL,
  `failure_code` VARCHAR(64) COLLATE utf8mb4_0900_as_cs NULL DEFAULT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `version` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_payments_payment_reference` UNIQUE (`payment_reference`),
  CONSTRAINT `uq_payments_order_id_attempt_no` UNIQUE (`order_id`, `attempt_no`),
  CONSTRAINT `uq_payments_order_id_request_key` UNIQUE (`order_id`, `request_key`),
  CONSTRAINT `uq_payments_successful_order_id` UNIQUE (`successful_order_id`),
  INDEX `ix_payments_order_id_payment_status` (`order_id`, `payment_status`),
  CONSTRAINT `ck_payments_amount` CHECK (amount > 0),
  CONSTRAINT `ck_payments_attempt` CHECK (attempt_no > 0),
  CONSTRAINT `ck_payments_currency` CHECK (currency = 'MYR'),
  CONSTRAINT `ck_payments_refund` CHECK (refund_status = 'NONE' OR payment_status = 'SUCCEEDED'),
  CONSTRAINT `ck_payments_processed_timestamp` CHECK (payment_status = 'INITIATED' OR processed_at IS NOT NULL),
  CONSTRAINT `ck_payments_refund_timestamp` CHECK (refund_status <> 'SUCCEEDED' OR refunded_at IS NOT NULL),
  CONSTRAINT `ck_payments_payment_method` CHECK (`payment_method` IN ('SIMULATED_CARD', 'SIMULATED_BANK', 'SIMULATED_WALLET')),
  CONSTRAINT `ck_payments_payment_status` CHECK (`payment_status` IN ('INITIATED', 'SUCCEEDED', 'FAILED', 'CANCELLED')),
  CONSTRAINT `ck_payments_refund_status` CHECK (`refund_status` IN ('NONE', 'PENDING', 'SUCCEEDED', 'FAILED')),
  CONSTRAINT `ck_payments_version` CHECK (version >= 0)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `deliveries` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `order_id` BIGINT NOT NULL,
  `delivery_status` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'PREPARING',
  `courier_name` VARCHAR(100) NULL DEFAULT NULL,
  `tracking_number` VARCHAR(100) NULL DEFAULT NULL,
  `shipped_at` DATETIME(6) NULL DEFAULT NULL,
  `ready_at` DATETIME(6) NULL DEFAULT NULL,
  `delivered_at` DATETIME(6) NULL DEFAULT NULL,
  `confirmed_at` DATETIME(6) NULL DEFAULT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `version` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_deliveries_order_id` UNIQUE (`order_id`),
  INDEX `ix_deliveries_delivery_status_updated_at` (`delivery_status`, `updated_at`),
  CONSTRAINT `ck_deliveries_shipped_fields` CHECK (delivery_status NOT IN ('SHIPPED', 'DELIVERED') OR (courier_name IS NOT NULL AND tracking_number IS NOT NULL AND shipped_at IS NOT NULL)),
  CONSTRAINT `ck_deliveries_ready_timestamp` CHECK (delivery_status NOT IN ('READY_FOR_PICKUP', 'COLLECTED') OR ready_at IS NOT NULL),
  CONSTRAINT `ck_deliveries_delivered_timestamp` CHECK (delivery_status NOT IN ('DELIVERED', 'COLLECTED') OR delivered_at IS NOT NULL),
  CONSTRAINT `ck_deliveries_confirmation` CHECK (confirmed_at IS NULL OR (delivered_at IS NOT NULL AND confirmed_at >= delivered_at)),
  CONSTRAINT `ck_deliveries_shipping_chronology` CHECK (delivered_at IS NULL OR shipped_at IS NULL OR delivered_at >= shipped_at),
  CONSTRAINT `ck_deliveries_pickup_chronology` CHECK (delivered_at IS NULL OR ready_at IS NULL OR delivered_at >= ready_at),
  CONSTRAINT `ck_deliveries_delivery_status` CHECK (`delivery_status` IN ('PREPARING', 'SHIPPED', 'READY_FOR_PICKUP', 'DELIVERED', 'COLLECTED', 'CANCELLED')),
  CONSTRAINT `ck_deliveries_version` CHECK (version >= 0)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `order_status_history` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `order_id` BIGINT NOT NULL,
  `actor_id` BIGINT NULL DEFAULT NULL,
  `sequence_no` INT NOT NULL,
  `from_status` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NULL DEFAULT NULL,
  `to_status` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL,
  `reason` VARCHAR(500) NULL DEFAULT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_order_status_history_order_id_sequence_no` UNIQUE (`order_id`, `sequence_no`),
  INDEX `ix_order_status_history_actor_id` (`actor_id`),
  CONSTRAINT `ck_order_status_history_sequence` CHECK (sequence_no > 0),
  CONSTRAINT `ck_order_status_history_previous_status` CHECK (from_status IS NULL OR from_status IN ('PENDING_PAYMENT', 'PAID', 'FULFILLING', 'COMPLETED', 'CANCELLED', 'EXPIRED', 'REFUND_PENDING', 'REFUNDED')),
  CONSTRAINT `ck_order_status_history_to_status` CHECK (`to_status` IN ('PENDING_PAYMENT', 'PAID', 'FULFILLING', 'COMPLETED', 'CANCELLED', 'EXPIRED', 'REFUND_PENDING', 'REFUNDED'))
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `conversations` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `listing_id` BIGINT NOT NULL,
  `buyer_id` BIGINT NOT NULL,
  `buyer_last_read_at` DATETIME(6) NULL DEFAULT NULL,
  `seller_last_read_at` DATETIME(6) NULL DEFAULT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_conversations_listing_id_buyer_id` UNIQUE (`listing_id`, `buyer_id`),
  INDEX `ix_conversations_buyer_id_updated_at` (`buyer_id`, `updated_at`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `messages` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `conversation_id` BIGINT NOT NULL,
  `sender_id` BIGINT NOT NULL,
  `client_message_key` BINARY(16) NOT NULL,
  `body` TEXT NOT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_messages_sender_id_client_message_key` UNIQUE (`sender_id`, `client_message_key`),
  INDEX `ix_messages_conversation_id_created_at_id` (`conversation_id`, `created_at`, `id`),
  CONSTRAINT `ck_messages_body_length` CHECK (CHAR_LENGTH(body) BETWEEN 1 AND 5000)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `notifications` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `notification_type` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL,
  `dedupe_key` VARCHAR(160) COLLATE utf8mb4_0900_as_cs NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `body` VARCHAR(500) NOT NULL,
  `payload` JSON NULL DEFAULT NULL,
  `read_at` DATETIME(6) NULL DEFAULT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_notifications_user_id_dedupe_key` UNIQUE (`user_id`, `dedupe_key`),
  INDEX `ix_notifications_user_id_read_at_created_at_id` (`user_id`, `read_at`, `created_at`, `id`),
  CONSTRAINT `ck_notifications_notification_type` CHECK (`notification_type` IN ('MESSAGE', 'OFFER', 'ORDER', 'PAYMENT', 'DELIVERY', 'REVIEW', 'ADMIN'))
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `reviews` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `order_id` BIGINT NOT NULL,
  `reviewer_id` BIGINT NOT NULL,
  `reviewee_id` BIGINT NOT NULL,
  `rating` TINYINT NOT NULL,
  `comment` TEXT NULL DEFAULT NULL,
  `moderation_status` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'VISIBLE',
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_reviews_order_id_reviewer_id` UNIQUE (`order_id`, `reviewer_id`),
  INDEX `ix_reviews_reviewee_id_moderation_status_created_at` (`reviewee_id`, `moderation_status`, `created_at`),
  INDEX `ix_reviews_reviewer_id` (`reviewer_id`),
  CONSTRAINT `ck_reviews_rating` CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT `ck_reviews_participants` CHECK (reviewer_id <> reviewee_id),
  CONSTRAINT `ck_reviews_comment_length` CHECK (comment IS NULL OR CHAR_LENGTH(comment) <= 2000),
  CONSTRAINT `ck_reviews_moderation_status` CHECK (`moderation_status` IN ('VISIBLE', 'HIDDEN'))
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `reports` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `reporter_id` BIGINT NOT NULL,
  `reported_user_id` BIGINT NULL DEFAULT NULL,
  `reported_listing_id` BIGINT NULL DEFAULT NULL,
  `reason_code` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL,
  `details` TEXT NOT NULL,
  `report_status` VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'OPEN',
  `assigned_admin_id` BIGINT NULL DEFAULT NULL,
  `resolution_note` TEXT NULL DEFAULT NULL,
  `resolved_at` DATETIME(6) NULL DEFAULT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `version` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  INDEX `ix_reports_report_status_created_at_id` (`report_status`, `created_at`, `id`),
  INDEX `ix_reports_reporter_id_created_at` (`reporter_id`, `created_at`),
  INDEX `ix_reports_reported_user_id` (`reported_user_id`),
  INDEX `ix_reports_reported_listing_id` (`reported_listing_id`),
  INDEX `ix_reports_assigned_admin_id` (`assigned_admin_id`),
  CONSTRAINT `ck_reports_target` CHECK ((reported_user_id IS NOT NULL AND reported_listing_id IS NULL) OR (reported_user_id IS NULL AND reported_listing_id IS NOT NULL)),
  CONSTRAINT `ck_reports_participants` CHECK (reported_user_id IS NULL OR reporter_id <> reported_user_id),
  CONSTRAINT `ck_reports_resolution` CHECK ((report_status IN ('RESOLVED', 'DISMISSED') AND assigned_admin_id IS NOT NULL AND resolution_note IS NOT NULL AND resolved_at IS NOT NULL) OR (report_status IN ('OPEN', 'IN_REVIEW') AND resolution_note IS NULL AND resolved_at IS NULL)),
  CONSTRAINT `ck_reports_reason_code` CHECK (`reason_code` IN ('SPAM', 'SCAM', 'PROHIBITED_ITEM', 'HARASSMENT', 'OTHER')),
  CONSTRAINT `ck_reports_report_status` CHECK (`report_status` IN ('OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED')),
  CONSTRAINT `ck_reports_version` CHECK (version >= 0)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `user_blocks` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `blocker_id` BIGINT NOT NULL,
  `blocked_id` BIGINT NOT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  CONSTRAINT `uq_user_blocks_blocker_id_blocked_id` UNIQUE (`blocker_id`, `blocked_id`),
  INDEX `ix_user_blocks_blocked_id_blocker_id` (`blocked_id`, `blocker_id`),
  CONSTRAINT `ck_user_blocks_participants` CHECK (blocker_id <> blocked_id)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `audit_logs` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `actor_id` BIGINT NULL DEFAULT NULL,
  `action_code` VARCHAR(80) COLLATE utf8mb4_0900_as_cs NOT NULL,
  `resource_type` VARCHAR(64) COLLATE utf8mb4_0900_as_cs NOT NULL,
  `resource_id` BIGINT NULL DEFAULT NULL,
  `details` JSON NULL DEFAULT NULL,
  `correlation_id` BINARY(16) NULL DEFAULT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  INDEX `ix_audit_logs_actor_id_created_at` (`actor_id`, `created_at`),
  INDEX `ix_audit_logs_resource_type_resource_id_created_at` (`resource_type`, `resource_id`, `created_at`),
  INDEX `ix_audit_logs_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Add relationships after all tables exist, including the listing/order reservation cycle.
ALTER TABLE `user_roles` ADD CONSTRAINT `fk_user_roles_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `user_roles` ADD CONSTRAINT `fk_user_roles_role_id` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `addresses` ADD CONSTRAINT `fk_addresses_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `fk_refresh_tokens_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `categories` ADD CONSTRAINT `fk_categories_parent_id` FOREIGN KEY (`parent_id`) REFERENCES `categories` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `listings` ADD CONSTRAINT `fk_listings_seller_id` FOREIGN KEY (`seller_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `listings` ADD CONSTRAINT `fk_listings_category_id` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `listings` ADD CONSTRAINT `fk_listings_reserved_order_id` FOREIGN KEY (`reserved_order_id`) REFERENCES `orders` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `listing_images` ADD CONSTRAINT `fk_listing_images_listing_id` FOREIGN KEY (`listing_id`) REFERENCES `listings` (`id`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `favourites` ADD CONSTRAINT `fk_favourites_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `favourites` ADD CONSTRAINT `fk_favourites_listing_id` FOREIGN KEY (`listing_id`) REFERENCES `listings` (`id`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `listing_views` ADD CONSTRAINT `fk_listing_views_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `listing_views` ADD CONSTRAINT `fk_listing_views_listing_id` FOREIGN KEY (`listing_id`) REFERENCES `listings` (`id`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `offers` ADD CONSTRAINT `fk_offers_listing_id` FOREIGN KEY (`listing_id`) REFERENCES `listings` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `offers` ADD CONSTRAINT `fk_offers_buyer_id` FOREIGN KEY (`buyer_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `offers` ADD CONSTRAINT `fk_offers_proposed_by_id` FOREIGN KEY (`proposed_by_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `offer_history` ADD CONSTRAINT `fk_offer_history_offer_id` FOREIGN KEY (`offer_id`) REFERENCES `offers` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `offer_history` ADD CONSTRAINT `fk_offer_history_actor_id` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `carts` ADD CONSTRAINT `fk_carts_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `cart_items` ADD CONSTRAINT `fk_cart_items_cart_id` FOREIGN KEY (`cart_id`) REFERENCES `carts` (`id`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `cart_items` ADD CONSTRAINT `fk_cart_items_listing_id` FOREIGN KEY (`listing_id`) REFERENCES `listings` (`id`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `orders` ADD CONSTRAINT `fk_orders_buyer_id` FOREIGN KEY (`buyer_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `orders` ADD CONSTRAINT `fk_orders_seller_id` FOREIGN KEY (`seller_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `order_items` ADD CONSTRAINT `fk_order_items_order_id` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `order_items` ADD CONSTRAINT `fk_order_items_listing_id` FOREIGN KEY (`listing_id`) REFERENCES `listings` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `order_items` ADD CONSTRAINT `fk_order_items_offer_id` FOREIGN KEY (`offer_id`) REFERENCES `offers` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `payments` ADD CONSTRAINT `fk_payments_order_id` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `deliveries` ADD CONSTRAINT `fk_deliveries_order_id` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `order_status_history` ADD CONSTRAINT `fk_order_status_history_order_id` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `order_status_history` ADD CONSTRAINT `fk_order_status_history_actor_id` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `conversations` ADD CONSTRAINT `fk_conversations_listing_id` FOREIGN KEY (`listing_id`) REFERENCES `listings` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `conversations` ADD CONSTRAINT `fk_conversations_buyer_id` FOREIGN KEY (`buyer_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `messages` ADD CONSTRAINT `fk_messages_conversation_id` FOREIGN KEY (`conversation_id`) REFERENCES `conversations` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `messages` ADD CONSTRAINT `fk_messages_sender_id` FOREIGN KEY (`sender_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `notifications` ADD CONSTRAINT `fk_notifications_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `reviews` ADD CONSTRAINT `fk_reviews_order_id` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `reviews` ADD CONSTRAINT `fk_reviews_reviewer_id` FOREIGN KEY (`reviewer_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `reviews` ADD CONSTRAINT `fk_reviews_reviewee_id` FOREIGN KEY (`reviewee_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `reports` ADD CONSTRAINT `fk_reports_reporter_id` FOREIGN KEY (`reporter_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `reports` ADD CONSTRAINT `fk_reports_reported_user_id` FOREIGN KEY (`reported_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `reports` ADD CONSTRAINT `fk_reports_reported_listing_id` FOREIGN KEY (`reported_listing_id`) REFERENCES `listings` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `reports` ADD CONSTRAINT `fk_reports_assigned_admin_id` FOREIGN KEY (`assigned_admin_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `user_blocks` ADD CONSTRAINT `fk_user_blocks_blocker_id` FOREIGN KEY (`blocker_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `user_blocks` ADD CONSTRAINT `fk_user_blocks_blocked_id` FOREIGN KEY (`blocked_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `audit_logs` ADD CONSTRAINT `fk_audit_logs_actor_id` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
