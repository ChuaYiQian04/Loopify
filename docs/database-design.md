# Loopify database reference

[Project overview](../README.md) · [Migration guide](../database/README.md) · [SQL migrations](../backend/src/main/resources/db/migration/)

Loopify uses MySQL for account data, listings, conversations, orders and moderation. The schema has 27 application tables. Media files live on disk, with their storage keys in MySQL.

The [editable ERD](diagrams/erd.drawio) shows the original marketplace relationships. It predates the Google sign-in and password recovery changes in V4–V6. The [data dictionary](#data-dictionary) includes those changes.

## How records fit together

| Workflow | Records and rules |
| --- | --- |
| Sign-in | `users` stores a password hash, a Google identity or both. `user_roles` grants access. Refresh sessions are separate from single-use password reset links. |
| Selling | One listing represents one item. Its first image is the cover. Categories can have a parent. |
| Negotiation | A buyer and seller discuss a listing in a private conversation. Offer history records proposals and responses. An accepted price lasts 24 hours and leaves the item available to other buyers. |
| Checkout | The cart holds references to listings. Checkout checks availability, calculates prices and creates one order per seller in a single transaction. Each order keeps the purchase details even if the listing or address changes later. |
| Payment | A 15-minute reservation protects each unpaid order. Separate attempts can fail or succeed. A unique generated key limits each order to one successful payment. |
| Handover | The seller ships the order or marks it ready for pickup. The buyer confirms receipt. Each participant can then review the other once. |
| Moderation | Reports target a listing or a member. The audit log records administrative changes and their reasons. |

## Order lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT
    PENDING_PAYMENT --> CANCELLED
    PENDING_PAYMENT --> EXPIRED
    PENDING_PAYMENT --> PAID
    PAID --> FULFILLING
    FULFILLING --> COMPLETED
    PAID --> REFUND_PENDING
    REFUND_PENDING --> REFUNDED
```

An unpaid cancellation or expiry releases the reserved items. A successful payment marks them sold and creates a delivery record. Before fulfilment starts, the buyer can request a full refund. A failed refund stays pending so it can be retried. Other sellers’ orders from the same checkout are independent.

## Storage conventions

- Monetary amounts use `DECIMAL(12,2)` in Malaysian ringgit. Courier shipping is the highest applicable fee per seller. Self-pickup is free.
- Timestamps use UTC with microsecond precision. Clients format dates for display.
- InnoDB tables use `utf8mb4` by default. Email comparisons ignore case. Google identifiers are case-sensitive.
- The API checks ownership, permissions and cross-table rules. MySQL enforces foreign keys, uniqueness and row-level checks.
- Deleting an account clears personal details and deactivates the account. Existing orders, messages, reviews and moderation history retain their references.

## Entity overview

| Table | Module | Purpose |
|---|---|---|
| [roles](#roles) | Authentication and users | Authorization capabilities, independent of marketplace buyer/seller activity. |
| [users](#users) | Authentication and users | One account can buy and sell; accounts are deactivated rather than removed. |
| [user_roles](#user_roles) | Authentication and users | Maps users to roles. |
| [addresses](#addresses) | Authentication and users | Editable address book; orders store independent snapshots. |
| [refresh_tokens](#refresh_tokens) | Authentication and users | Rotating, revocable sessions for web and mobile. |
| [password_resets](#password_resets) | Authentication and users | One outstanding password reset per account. |
| [categories](#categories) | Marketplace and listings | Optional parent hierarchy of active or inactive listing categories. |
| [listings](#listings) | Marketplace and listings | One unique preloved item per listing; checkout takes exclusive possession temporarily. |
| [listing_images](#listing_images) | Marketplace and listings | Ordered listing images; position zero is the cover image. |
| [favourites](#favourites) | Marketplace and listings | One row for each user and listing pair. |
| [listing_views](#listing_views) | Marketplace and listings | Bounded signed-in recently viewed history, not an event per page refresh. |
| [offers](#offers) | Offers and carts | Negotiation thread between a listing owner and one buyer. |
| [offer_history](#offer_history) | Offers and carts | Append-only negotiation events including the initial proposal. |
| [carts](#carts) | Offers and carts | Persistent cart per account; no cart-level reservation. |
| [cart_items](#cart_items) | Offers and carts | Unique listing references; prices are recalculated at checkout. |
| [orders](#orders) | Orders, payments and delivery | One buyer and one seller per order, grouped by a checkout identifier. |
| [order_items](#order_items) | Orders, payments and delivery | Immutable listing/title/cover/condition/price snapshots; quantity is always one. |
| [payments](#payments) | Orders, payments and delivery | Separate simulated payment attempts and full-refund progress; never card data. |
| [deliveries](#deliveries) | Orders, payments and delivery | At most one delivery/pickup record for each paid seller order. |
| [order_status_history](#order_status_history) | Orders, payments and delivery | Append-only status history including initial order creation. |
| [conversations](#conversations) | Conversations and messaging | Two-party listing enquiries: one conversation per listing and interested buyer. |
| [messages](#messages) | Conversations and messaging | Durable plain-text messages, delivered over authenticated WebSocket. |
| [notifications](#notifications) | Reviews and notifications | Recipient-specific persistent notifications; clients refetch authorized resources. |
| [reviews](#reviews) | Reviews and notifications | One review in each direction per completed seller order. |
| [reports](#reports) | Reports and moderation | Reports have an explicit FK target and an auditable administrator decision. |
| [user_blocks](#user_blocks) | Reports and moderation | Directional blocking; either direction restricts new interactions. |
| [audit_logs](#audit_logs) | Administrative audit logs | Append-only administrative audit trail; resource references survive resource changes. |

## Data dictionary

**PK** means primary key, **FK** means foreign key and **UK** identifies a column in a unique key. A composite key applies to the combination of its columns. See the [relationship table](#foreign-keys-relationships-and-deletion-rules) for each deletion rule.

Most tables use a generated `BIGINT` named `id`. The exception is `password_resets`, where `user_id` is the primary key. The index lists omit indexes MySQL creates solely to support foreign keys.

### roles

Authorization capabilities, independent of marketplace buyer/seller activity.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| code | VARCHAR(32) | No | UK | none | Stable role code: USER or ADMIN. |
| description | VARCHAR(255) | No | — | none | Human-readable role purpose. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(code)`.

Secondary indexes: none beyond PK/unique and required FK indexes.

- CHECK code IN (USER, ADMIN).

### users

One account can buy and sell; accounts are deactivated rather than removed.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| email | VARCHAR(254) | No | UK | none | Trimmed, canonical lowercase login address; case-insensitive uniqueness. |
| password_hash | VARCHAR(255) | Yes | - | NULL | Adaptive password hash. NULL for Google-only accounts. |
| display_name | VARCHAR(80) | No | — | none | Public display name; need not be unique. |
| phone | VARCHAR(32) | Yes | — | NULL | Private optional contact number. |
| avatar_url | VARCHAR(1024) | Yes | — | NULL | Managed profile media URL or storage key. |
| bio | TEXT | Yes | — | NULL | Optional public biography. |
| account_status | VARCHAR(24) | No | — | 'ACTIVE' | Allowed values: ACTIVE, SUSPENDED, DEACTIVATED. |
| deleted_at | DATETIME(6) | Yes | — | NULL | Soft deactivation instant; retained identity remains referenced. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |
| updated_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Last mutation instant in UTC; explicitly maintained by the application. |
| version | BIGINT | No | — | 0 | Optimistic lock counter, mapped with JPA @Version. |
| google_subject | VARCHAR(255) | Yes | UK | NULL | Case-sensitive Google identifier. An account can use Google, a password or both. |

Unique constraints: `(email)` and `(google_subject)`.

Secondary indexes: `(account_status, created_at)`.

- Account status gates every privileged operation, including WebSocket authorization.

### password_resets

V4 limits each account to a single outstanding reset. A successful change consumes the token and revokes refresh sessions in one transaction.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| user_id | BIGINT | No | PK, FK | none | References users.id with cascading deletion. |
| token_hash | BINARY(32) | No | UK | none | SHA-256 digest of the emailed random token. |
| requested_at | DATETIME(6) | No | — | none | UTC request time for the one-minute cooldown. |
| expires_at | DATETIME(6) | No | — | none | UTC deadline 15 minutes after issuance. |

### user_roles

Each row assigns one role to one account.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| user_id | BIGINT | No | FK, UK | none | Account receiving permission. |
| role_id | BIGINT | No | FK, UK | none | Assigned permission. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(user_id, role_id)`.

Secondary indexes: `(role_id, user_id)`.

- Registration grants USER. The createAdmin task grants ADMIN alone. Authentication rejects accounts with both roles.

### addresses

Editable address book; orders store independent snapshots.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| user_id | BIGINT | No | FK | none | Address owner. |
| label | VARCHAR(40) | No | — | none | User label such as Home. |
| recipient_name | VARCHAR(100) | No | — | none | Recipient name. |
| phone | VARCHAR(32) | No | — | none | Recipient contact number. |
| line1 | VARCHAR(255) | No | — | none | First address line. |
| line2 | VARCHAR(255) | Yes | — | NULL | Second address line. |
| city | VARCHAR(100) | No | — | none | City. |
| state_region | VARCHAR(100) | No | — | none | State or region. |
| postal_code | VARCHAR(20) | No | — | none | Postal code; preserve leading zeros. |
| country_code | CHAR(2) | No | — | 'MY' | ISO country code. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |
| updated_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Last mutation instant in UTC; explicitly maintained by the application. |

Unique constraints: primary key only.

Secondary indexes: `(user_id)`.

- Buyers choose the delivery address at checkout.

### refresh_tokens

Rotating, revocable sessions for web and mobile.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| user_id | BIGINT | No | FK | none | Session account. |
| token_hash | BINARY(32) | No | UK | none | SHA-256 digest of cryptographically random refresh token; raw token never persisted. |
| family_id | BINARY(16) | No | — | none | Random rotation-family identifier; revoke the family on reuse detection. |
| expires_at | DATETIME(6) | No | — | none | Absolute token expiry. |
| revoked_at | DATETIME(6) | Yes | — | NULL | Set on logout, rotation, compromise or suspension. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(token_hash)`.

Secondary indexes: `(user_id, revoked_at)`; `(family_id)`; `(expires_at)`.

- Rotation revokes the old token and creates its replacement in one transaction. The old digest allows reuse detection.

### categories

Optional parent hierarchy of active or inactive listing categories.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| parent_id | BIGINT | Yes | FK | NULL | Optional parent category; roots have no parent. |
| name | VARCHAR(100) | No | — | none | Display name. |
| slug | VARCHAR(120) | No | UK | none | Globally unique URL slug. |
| is_active | BOOLEAN | No | — | 1 | Inactive categories cannot receive new listings. |
| sort_order | INT | No | — | 0 | Nonnegative sibling display ordering. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |
| updated_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Last mutation instant in UTC; explicitly maintained by the application. |
| version | BIGINT | No | — | 0 | Optimistic lock counter, mapped with JPA @Version. |

Unique constraints: `(slug)`.

Secondary indexes: `(parent_id, is_active, sort_order)`.

- The category tree has two levels. A child category belongs to a root category.

### listings

One unique preloved item per listing; checkout takes exclusive possession temporarily.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| seller_id | BIGINT | No | FK | none | Owner of the item. |
| category_id | BIGINT | No | FK | none | Assigned category. |
| title | VARCHAR(160) | No | — | none | Searchable listing title. |
| description | TEXT | No | — | none | Item details. |
| item_condition | VARCHAR(24) | No | — | none | Allowed values: BRAND_NEW, LIKE_NEW, GOOD, FAIR, POOR. |
| price | DECIMAL(12,2) | No | — | none | Positive asking price in MYR. |
| currency | CHAR(3) | No | — | 'MYR' | Fixed portfolio currency. |
| city | VARCHAR(100) | No | — | none | Public approximate location. |
| state_region | VARCHAR(100) | No | — | none | Public state/region; never expose a private address. |
| listing_status | VARCHAR(24) | No | — | 'DRAFT' | Allowed values: DRAFT, ACTIVE, INACTIVE, RESERVED, SOLD, REMOVED. |
| moderation_status | VARCHAR(24) | No | — | 'VISIBLE' | Allowed values: VISIBLE, HIDDEN. |
| allows_courier | BOOLEAN | No | — | 1 | Courier option supported. |
| allows_pickup | BOOLEAN | No | — | 1 | Self-pickup option supported. |
| courier_fee | DECIMAL(12,2) | No | — | none | Seller-set courier fee for this listing. Only the highest fee applies per seller order. |
| reserved_order_id | BIGINT | Yes | FK | NULL | Temporary order owner of reservation; reference added after orders during migration. |
| reservation_expires_at | DATETIME(6) | Yes | — | NULL | 15-minute checkout deadline, matching the pending order deadline. |
| view_count | BIGINT | No | — | 0 | Approximate aggregate view counter, independent of signed-in recency records. |
| sold_at | DATETIME(6) | Yes | — | NULL | Successful simulated payment instant. |
| deleted_at | DATETIME(6) | Yes | — | NULL | Soft removal instant; purchased listing remains retained. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |
| updated_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Last mutation instant in UTC; explicitly maintained by the application. |
| version | BIGINT | No | — | 0 | Optimistic lock counter, mapped with JPA @Version. |

Unique constraints: primary key only.

Secondary indexes: `(seller_id, listing_status, created_at, id)`; `(category_id, listing_status, moderation_status, created_at, id)`; `(listing_status, moderation_status, price, id)`; `(listing_status, moderation_status, created_at, id)`; `(reservation_expires_at)`; `(reserved_order_id)`.

- CHECK price > 0, courier_fee >= 0, view_count >= 0, currency = MYR and at least one fulfilment option.
- CHECK RESERVED requires reserved_order_id and reservation_expires_at; all other states require both NULL. Service verifies the order contains this listing.

### listing_images

Ordered listing images; position zero is the cover image.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| listing_id | BIGINT | No | FK, UK | none | Listing with these images. |
| storage_key | VARCHAR(512) | No | — | none | Managed immutable media key, not raw binary image. |
| position | INT | No | UK | none | Nonnegative display slot; zero is cover. |
| alt_text | VARCHAR(255) | Yes | — | NULL | Accessible image description. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(listing_id, position)`.

Secondary indexes: none beyond PK/unique and required FK indexes.

- Image positions start at zero. A published listing needs a cover image at position zero.

### favourites

One row per user and saved listing.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| user_id | BIGINT | No | FK, UK | none | User saving the item. |
| listing_id | BIGINT | No | FK, UK | none | Saved listing. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(user_id, listing_id)`.

Secondary indexes: `(user_id, created_at, id)`; `(listing_id)`.

### listing_views

Bounded signed-in recently viewed history, not an event per page refresh.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| user_id | BIGINT | No | FK, UK | none | Signed-in viewer. |
| listing_id | BIGINT | No | FK, UK | none | Viewed listing. |
| last_viewed_at | DATETIME(6) | No | — | none | Upsert timestamp for the user/listing pair. |
| view_count | INT | No | — | 1 | Number of rate-limited views for this pair. |

Unique constraints: `(user_id, listing_id)`.

Secondary indexes: `(user_id, last_viewed_at, id)`; `(listing_id)`.

- Each saved view count is positive. Guest history stays on the client.

### offers

Negotiation thread between a listing owner and one buyer.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| listing_id | BIGINT | No | FK | none | Item being negotiated. |
| buyer_id | BIGINT | No | FK | none | Interested buyer, distinct from listing seller. |
| current_amount | DECIMAL(12,2) | No | — | none | Current whole-item proposal; positive MYR amount. |
| proposed_by_id | BIGINT | No | FK | none | Buyer or listing seller responsible for current amount. |
| offer_status | VARCHAR(24) | No | — | 'PENDING' | Allowed values: PENDING, COUNTERED, ACCEPTED, REJECTED, WITHDRAWN, EXPIRED, CONSUMED. |
| expires_at | DATETIME(6) | No | — | none | Current proposal deadline; initial/counter proposals default to 24 hours. |
| accepted_at | DATETIME(6) | Yes | — | NULL | Time of last acceptance. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |
| updated_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Last mutation instant in UTC; explicitly maintained by the application. |
| version | BIGINT | No | — | 0 | Optimistic lock counter, mapped with JPA @Version. |

Unique constraints: primary key only.

Secondary indexes: `(buyer_id, offer_status, updated_at)`; `(listing_id, buyer_id, offer_status)`; `(offer_status, expires_at)`.

- CHECK current_amount > 0. Service verifies participants and buyer <> seller, and allows at most one nonterminal thread for a listing/buyer under a listing lock.
- Acceptance extends validity to 24 hours from acceptance and does not reserve. Accepted amount is frozen. Checkout claims it under lock; CONSUMED is terminal even if that order expires.

### offer_history

Append-only negotiation events including the initial proposal.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| offer_id | BIGINT | No | FK, UK | none | Negotiation thread. |
| actor_id | BIGINT | Yes | FK | NULL | Participant acting; NULL for scheduled expiration. |
| sequence_no | INT | No | UK | none | Positive per-offer sequence number. |
| event_type | VARCHAR(24) | No | — | none | Allowed values: PROPOSED, COUNTERED, ACCEPTED, REJECTED, WITHDRAWN, EXPIRED, CONSUMED. |
| amount | DECIMAL(12,2) | No | — | none | Current offer amount after the event. |
| note | VARCHAR(500) | Yes | — | NULL | Optional negotiation message. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(offer_id, sequence_no)`.

Secondary indexes: none beyond PK/unique and required FK indexes.

- Offer changes and their history entries share a transaction. Sequence numbers and amounts are positive.

### carts

Persistent cart per account; no cart-level reservation.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| user_id | BIGINT | No | FK, UK | none | Cart owner. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |
| updated_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Last mutation instant in UTC; explicitly maintained by the application. |
| version | BIGINT | No | — | 0 | Optimistic lock counter, mapped with JPA @Version. |

Unique constraints: `(user_id)`.

Secondary indexes: none beyond PK/unique and required FK indexes.

### cart_items

Unique listing references; prices are recalculated at checkout.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| cart_id | BIGINT | No | FK, UK | none | Containing cart. |
| listing_id | BIGINT | No | FK, UK | none | Desired unique item. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(cart_id, listing_id)`.

Secondary indexes: `(listing_id)`.

- No quantity or client price column. Service rejects self-purchases; sold items may remain visible as unavailable until removed. Accepted offers are selected by backend at checkout.

### orders

One buyer and one seller per order, grouped by a checkout identifier.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| checkout_key | BINARY(16) | No | UK | none | Client-generated UUID idempotency key, scoped to authenticated buyer; reused retries must have identical request data. |
| checkout_fingerprint | BINARY(32) | No | — | none | SHA-256 of canonical validated request (listing IDs, fulfilment selections and address IDs); detects key reuse with different input. |
| buyer_id | BIGINT | No | FK, UK | none | Purchasing account. |
| seller_id | BIGINT | No | FK, UK | none | Selling account. |
| buyer_name_snapshot | VARCHAR(100) | No | — | none | Buyer display name at checkout. |
| seller_name_snapshot | VARCHAR(100) | No | — | none | Seller display name at checkout. |
| order_status | VARCHAR(24) | No | — | 'PENDING_PAYMENT' | Allowed values: PENDING_PAYMENT, PAID, FULFILLING, COMPLETED, CANCELLED, EXPIRED, REFUND_PENDING, REFUNDED. |
| currency | CHAR(3) | No | — | 'MYR' | Currency for every order amount. |
| subtotal | DECIMAL(12,2) | No | — | none | Sum of immutable item unit prices. |
| shipping_fee | DECIMAL(12,2) | No | — | none | Highest selected courier fee for this seller, or zero for pickup. |
| total_amount | DECIMAL(12,2) | No | — | none | Subtotal plus shipping fee; backend calculated. |
| delivery_method | VARCHAR(24) | No | — | none | Allowed values: COURIER, SELF_PICKUP. |
| recipient_name | VARCHAR(100) | Yes | — | NULL | Courier recipient snapshot; NULL for pickup. |
| recipient_phone | VARCHAR(32) | Yes | — | NULL | Courier phone snapshot; NULL for pickup. |
| address_line1 | VARCHAR(255) | Yes | — | NULL | Courier address snapshot. |
| address_line2 | VARCHAR(255) | Yes | — | NULL | Optional courier second line. |
| city | VARCHAR(100) | Yes | — | NULL | Courier city snapshot. |
| state_region | VARCHAR(100) | Yes | — | NULL | Courier state snapshot. |
| postal_code | VARCHAR(20) | Yes | — | NULL | Courier postal code snapshot. |
| country_code | CHAR(2) | Yes | — | NULL | Courier country snapshot. |
| pickup_location | VARCHAR(500) | Yes | — | NULL | Agreed private pickup instructions; required for pickup, NULL for courier. |
| payment_due_at | DATETIME(6) | No | — | none | 15 minutes after checkout; immutable deadline for this order. |
| paid_at | DATETIME(6) | Yes | — | NULL | First successful simulated payment. |
| completed_at | DATETIME(6) | Yes | — | NULL | Buyer delivery or pickup confirmation. |
| cancelled_at | DATETIME(6) | Yes | — | NULL | Cancellation or expiration instant. |
| cancellation_reason | VARCHAR(255) | Yes | — | NULL | User/admin/system cancellation reason. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |
| updated_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Last mutation instant in UTC; explicitly maintained by the application. |
| version | BIGINT | No | — | 0 | Optimistic lock counter, mapped with JPA @Version. |

Unique constraints: `(buyer_id, checkout_key, seller_id)`.

Secondary indexes: `(buyer_id, created_at, id)`; `(seller_id, order_status, created_at, id)`; `(order_status, payment_due_at)`.

- CHECK buyer_id <> seller_id; subtotal > 0; shipping_fee >= 0; total_amount = subtotal + shipping_fee; currency = MYR.
- CHECK COURIER requires all address fields except line2 and no pickup_location; SELF_PICKUP requires pickup_location, zero shipping and NULL address fields.
- All seller orders in one checkout are created atomically; payments and subsequent cancellations are independent per seller. No FK to mutable address book.

### order_items

Immutable listing/title/cover/condition/price snapshots; quantity is always one.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| order_id | BIGINT | No | FK, UK | none | Owning seller order. |
| listing_id | BIGINT | No | FK, UK | none | Original retained listing. |
| offer_id | BIGINT | Yes | FK, UK | NULL | Accepted offer consumed for this item; NULL means asking price. |
| title_snapshot | VARCHAR(160) | No | — | none | Listing title at purchase. |
| image_key_snapshot | VARCHAR(512) | No | — | none | Cover media key retained for order history. |
| condition_snapshot | VARCHAR(24) | No | — | none | Allowed values: BRAND_NEW, LIKE_NEW, GOOD, FAIR, POOR. |
| unit_price | DECIMAL(12,2) | No | — | none | Actual asking or accepted price, frozen at checkout. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(order_id, listing_id)`; `(offer_id)`.

Secondary indexes: `(listing_id)`.

- CHECK unit_price > 0. Service verifies listing.seller_id = order.seller_id and accepted offer matches buyer/listing and has not expired.
- A listing can appear in more than one historical order after cancellation or expiry. Its reservation prevents competing purchases.

### payments

Separate simulated payment attempts and full-refund progress; never card data.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| order_id | BIGINT | No | FK, UK | none | Order being paid. |
| attempt_no | INT | No | UK | none | Positive per-order attempt sequence. |
| payment_reference | VARCHAR(64) | No | UK | none | Unique server-generated public simulation reference. |
| request_key | BINARY(16) | No | UK | none | Caller retry idempotency UUID scoped to this order. |
| payment_method | VARCHAR(24) | No | — | none | Allowed values: SIMULATED_CARD, SIMULATED_BANK, SIMULATED_WALLET. |
| amount | DECIMAL(12,2) | No | — | none | Exact order total; immutable for this attempt. |
| currency | CHAR(3) | No | — | 'MYR' | Same as order currency. |
| payment_status | VARCHAR(24) | No | — | 'INITIATED' | Allowed values: INITIATED, SUCCEEDED, FAILED, CANCELLED. |
| successful_order_id | BIGINT | Yes | UK, GEN | generated expression | Stored generated expression: CASE WHEN payment_status = SUCCEEDED THEN order_id ELSE NULL END; uniqueness allows one successful attempt per order. |
| refund_status | VARCHAR(24) | No | — | 'NONE' | Allowed values: NONE, PENDING, SUCCEEDED, FAILED. |
| processed_at | DATETIME(6) | Yes | — | NULL | Attempt finalization instant. |
| refunded_at | DATETIME(6) | Yes | — | NULL | Full refund success instant. |
| failure_code | VARCHAR(64) | Yes | — | NULL | Safe simulation failure reason. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |
| updated_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Last mutation instant in UTC; explicitly maintained by the application. |
| version | BIGINT | No | — | 0 | Optimistic lock counter, mapped with JPA @Version. |

Unique constraints: `(payment_reference)`; `(order_id, attempt_no)`; `(order_id, request_key)`; `(successful_order_id)`.

Secondary indexes: `(order_id, payment_status)`.

- CHECK amount > 0, attempt_no > 0, currency = MYR; refund_status <> NONE requires payment_status = SUCCEEDED.
- successful_order_id is generated, not a separately writable FK. Successful payment remains SUCCEEDED after refund, preserving its uniqueness guard.
- Order row lock serializes initiation/result/refund and prevents multiple in-flight attempts. Failed attempts can retry until payment_due_at. Full refunds only; no partial-refund ledger in this version.

### deliveries

At most one delivery/pickup record for each paid seller order.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| order_id | BIGINT | No | FK, UK | none | Paid order and authoritative delivery method. |
| delivery_status | VARCHAR(24) | No | — | 'PREPARING' | Allowed values: PREPARING, SHIPPED, READY_FOR_PICKUP, DELIVERED, COLLECTED, CANCELLED. |
| courier_name | VARCHAR(100) | Yes | — | NULL | Courier name; required when courier order is shipped. |
| tracking_number | VARCHAR(100) | Yes | — | NULL | Courier tracking identifier; not globally unique. |
| shipped_at | DATETIME(6) | Yes | — | NULL | Courier dispatch instant. |
| ready_at | DATETIME(6) | Yes | — | NULL | Pickup-ready instant. |
| delivered_at | DATETIME(6) | Yes | — | NULL | Courier delivery or pickup collection instant. |
| confirmed_at | DATETIME(6) | Yes | — | NULL | Buyer confirmation, completing the order. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |
| updated_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Last mutation instant in UTC; explicitly maintained by the application. |
| version | BIGINT | No | — | 0 | Optimistic lock counter, mapped with JPA @Version. |

Unique constraints: `(order_id)`.

Secondary indexes: `(delivery_status, updated_at)`.

- The order specifies courier delivery or pickup. The buyer confirms delivery or collection.

### order_status_history

Append-only status history including initial order creation.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| order_id | BIGINT | No | FK, UK | none | Order that changed. |
| actor_id | BIGINT | Yes | FK | NULL | User/admin; NULL for scheduled/payment processing actions. |
| sequence_no | INT | No | UK | none | Positive ordered event number. |
| from_status | VARCHAR(24) | Yes | — | NULL | Previous order_status value; NULL only for initial event. |
| to_status | VARCHAR(24) | No | — | none | Allowed values: PENDING_PAYMENT, PAID, FULFILLING, COMPLETED, CANCELLED, EXPIRED, REFUND_PENDING, REFUNDED. |
| reason | VARCHAR(500) | Yes | — | NULL | Safe human-readable transition reason. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(order_id, sequence_no)`.

Secondary indexes: none beyond PK/unique and required FK indexes.

- Each status change adds a history row in the same transaction. Sequence numbers are positive and the first event has no prior status.

### conversations

Two-party listing enquiries: one conversation per listing and interested buyer.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| listing_id | BIGINT | No | FK, UK | none | Listing context; seller identity follows the immutable listing seller. |
| buyer_id | BIGINT | No | FK, UK | none | Interested buyer, distinct from seller. |
| buyer_last_read_at | DATETIME(6) | Yes | — | NULL | Timestamp through which buyer read messages. |
| seller_last_read_at | DATETIME(6) | Yes | — | NULL | Timestamp through which seller read messages. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |
| updated_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Last mutation instant in UTC; explicitly maintained by the application. |

Unique constraints: `(listing_id, buyer_id)`.

Secondary indexes: `(buyer_id, updated_at)`.

- A conversation links a buyer to a listing. The listing identifies the seller. Read markers advance independently for each participant.

### messages

Durable plain-text messages, delivered over authenticated WebSocket.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| conversation_id | BIGINT | No | FK | none | Private conversation. |
| sender_id | BIGINT | No | FK, UK | none | Must be one of the two conversation participants. |
| client_message_key | BINARY(16) | No | UK | none | Client UUID for safe send retries, scoped to sender. |
| body | TEXT | No | — | none | Plain text, 1–5000 characters, escaped when rendered. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(sender_id, client_message_key)`.

Secondary indexes: `(conversation_id, created_at, id)`.

- Messages from the other participant are unread if they arrived after the reader’s last read marker. Retrying a send with the same key returns the original message.

### notifications

Recipient-specific persistent notifications; clients refetch authorized resources.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| user_id | BIGINT | No | FK, UK | none | Recipient. |
| notification_type | VARCHAR(24) | No | — | none | Allowed values: MESSAGE, OFFER, ORDER, PAYMENT, DELIVERY, REVIEW, ADMIN. |
| dedupe_key | VARCHAR(160) | No | UK | none | Stable business-event key, including source ID and version/sequence. |
| title | VARCHAR(160) | No | — | none | Display heading. |
| body | VARCHAR(500) | No | — | none | Safe summary without secrets. |
| payload | JSON | Yes | — | NULL | Small routing metadata; advisory IDs are not relational FKs, never an authority or canonical business data. |
| read_at | DATETIME(6) | Yes | — | NULL | NULL means unread. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(user_id, dedupe_key)`.

Secondary indexes: `(user_id, read_at, created_at, id)`.

- Notifications carry routing information. Clients fetch the current record through the authenticated API.

### reviews

One review in each direction per completed seller order.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| order_id | BIGINT | No | FK, UK | none | Eligible completed order. |
| reviewer_id | BIGINT | No | FK, UK | none | Buyer or seller writing the review. |
| reviewee_id | BIGINT | No | FK | none | The other transaction participant. |
| rating | TINYINT | No | — | none | Integer from 1 to 5. |
| comment | TEXT | Yes | — | NULL | Optional review text; maximum 2000 characters enforced by service. |
| moderation_status | VARCHAR(24) | No | — | 'VISIBLE' | Allowed values: VISIBLE, HIDDEN. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(order_id, reviewer_id)`.

Secondary indexes: `(reviewee_id, moderation_status, created_at)`.

- Ratings range from 1 to 5. Only the buyer and seller on a completed order can review each other. Public averages use visible reviews.

### reports

Reports have an explicit FK target and an auditable administrator decision.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| reporter_id | BIGINT | No | FK | none | Submitting user. |
| reported_user_id | BIGINT | Yes | FK | NULL | Target account, mutually exclusive with target listing. |
| reported_listing_id | BIGINT | Yes | FK | NULL | Target listing, mutually exclusive with target account. |
| reason_code | VARCHAR(24) | No | — | none | Allowed values: SPAM, SCAM, PROHIBITED_ITEM, HARASSMENT, OTHER. |
| details | TEXT | No | — | none | Reporter explanation. |
| report_status | VARCHAR(24) | No | — | 'OPEN' | Allowed values: OPEN, IN_REVIEW, RESOLVED, DISMISSED. |
| assigned_admin_id | BIGINT | Yes | FK | NULL | Optional reviewing administrator; service checks ADMIN role. |
| resolution_note | TEXT | Yes | — | NULL | Required when resolved/dismissed. |
| resolved_at | DATETIME(6) | Yes | — | NULL | Required when resolved/dismissed. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |
| updated_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Last mutation instant in UTC; explicitly maintained by the application. |
| version | BIGINT | No | — | 0 | Optimistic lock counter, mapped with JPA @Version. |

Unique constraints: primary key only.

Secondary indexes: `(report_status, created_at, id)`; `(reporter_id, created_at)`; `(reported_user_id)`; `(reported_listing_id)`; `(assigned_admin_id)`.

- CHECK exactly one of reported_user_id / reported_listing_id is non-NULL; reported_user_id must differ from reporter_id. Service rejects reporting own listings and verifies resolution state fields.

### user_blocks

Directional blocking; either direction restricts new interactions.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| blocker_id | BIGINT | No | FK, UK | none | User initiating the block. |
| blocked_id | BIGINT | No | FK, UK | none | Blocked account. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(blocker_id, blocked_id)`.

Secondary indexes: `(blocked_id, blocker_id)`.

- CHECK blocker_id <> blocked_id. Either-direction block rejects new messages, offers and checkout. Existing order fulfilment, transaction access and reporting remain available; historic conversations remain readable.

### audit_logs

Append-only administrative audit trail; resource references survive resource changes.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Generated row ID. |
| actor_id | BIGINT | Yes | FK | NULL | Administrator; NULL only for system maintenance. |
| action_code | VARCHAR(80) | No | — | none | Stable operation name, such as USER_SUSPENDED. |
| resource_type | VARCHAR(64) | No | — | none | Audited entity type. |
| resource_id | BIGINT | Yes | — | NULL | Historical resource ID, deliberately no polymorphic FK. |
| details | JSON | Yes | — | NULL | Redacted change summary; no passwords, tokens or unnecessary address data. |
| correlation_id | BINARY(16) | Yes | — | NULL | Request correlation UUID. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: primary key only.

Secondary indexes: `(actor_id, created_at)`; `(resource_type, resource_id, created_at)`; `(created_at)`.

- Each moderation change and its audit entry share a transaction. A historical resource ID does not grant access to the resource.

## Foreign keys, relationships and deletion rules

All references target the parent `id`, with ON UPDATE RESTRICT. Each child has exactly one parent unless marked nullable (zero or one). A parent may have zero children; unique single-column FKs limit that to zero or one. No requirement for at least one child is implied by an FK.

| Child FK | Parent | Parents per child | Children per parent | ON DELETE |
|---|---|---|---|---|
| password_resets.user_id | users.id | 1 | 0..1 | CASCADE |
| user_roles.user_id | users.id | 1 | 0..many | CASCADE |
| user_roles.role_id | roles.id | 1 | 0..many | RESTRICT |
| addresses.user_id | users.id | 1 | 0..many | CASCADE |
| refresh_tokens.user_id | users.id | 1 | 0..many | CASCADE |
| categories.parent_id | categories.id | 0..1 | 0..many | RESTRICT |
| listings.seller_id | users.id | 1 | 0..many | RESTRICT |
| listings.category_id | categories.id | 1 | 0..many | RESTRICT |
| listings.reserved_order_id | orders.id | 0..1 | 0..many | RESTRICT |
| listing_images.listing_id | listings.id | 1 | 0..many | CASCADE |
| favourites.user_id | users.id | 1 | 0..many | CASCADE |
| favourites.listing_id | listings.id | 1 | 0..many | CASCADE |
| listing_views.user_id | users.id | 1 | 0..many | CASCADE |
| listing_views.listing_id | listings.id | 1 | 0..many | CASCADE |
| offers.listing_id | listings.id | 1 | 0..many | RESTRICT |
| offers.buyer_id | users.id | 1 | 0..many | RESTRICT |
| offers.proposed_by_id | users.id | 1 | 0..many | RESTRICT |
| offer_history.offer_id | offers.id | 1 | 0..many | RESTRICT |
| offer_history.actor_id | users.id | 0..1 | 0..many | RESTRICT |
| carts.user_id | users.id | 1 | 0..1 | CASCADE |
| cart_items.cart_id | carts.id | 1 | 0..many | CASCADE |
| cart_items.listing_id | listings.id | 1 | 0..many | CASCADE |
| orders.buyer_id | users.id | 1 | 0..many | RESTRICT |
| orders.seller_id | users.id | 1 | 0..many | RESTRICT |
| order_items.order_id | orders.id | 1 | 0..many | RESTRICT |
| order_items.listing_id | listings.id | 1 | 0..many | RESTRICT |
| order_items.offer_id | offers.id | 0..1 | 0..1 | RESTRICT |
| payments.order_id | orders.id | 1 | 0..many | RESTRICT |
| deliveries.order_id | orders.id | 1 | 0..1 | RESTRICT |
| order_status_history.order_id | orders.id | 1 | 0..many | RESTRICT |
| order_status_history.actor_id | users.id | 0..1 | 0..many | RESTRICT |
| conversations.listing_id | listings.id | 1 | 0..many | RESTRICT |
| conversations.buyer_id | users.id | 1 | 0..many | RESTRICT |
| messages.conversation_id | conversations.id | 1 | 0..many | RESTRICT |
| messages.sender_id | users.id | 1 | 0..many | RESTRICT |
| notifications.user_id | users.id | 1 | 0..many | CASCADE |
| reviews.order_id | orders.id | 1 | 0..many | RESTRICT |
| reviews.reviewer_id | users.id | 1 | 0..many | RESTRICT |
| reviews.reviewee_id | users.id | 1 | 0..many | RESTRICT |
| reports.reporter_id | users.id | 1 | 0..many | RESTRICT |
| reports.reported_user_id | users.id | 0..1 | 0..many | RESTRICT |
| reports.reported_listing_id | listings.id | 0..1 | 0..many | RESTRICT |
| reports.assigned_admin_id | users.id | 0..1 | 0..many | RESTRICT |
| user_blocks.blocker_id | users.id | 1 | 0..many | RESTRICT |
| user_blocks.blocked_id | users.id | 1 | 0..many | RESTRICT |
| audit_logs.actor_id | users.id | 0..1 | 0..many | RESTRICT |

`payments.successful_order_id` is a generated uniqueness guard derived from order_id, not an additional relationship. Audit resource IDs and notification metadata are explicitly nonrelational references.
