# Loopify database design

Design date: 13 December 2026. Initial Flyway implementation: 14 December 2026. The database schema is implemented; JPA entities, registration, authentication and marketplace services remain subsequent work.

## Introduction

Loopify is a C2C preloved marketplace using one shared Spring Boot API for React web and Expo mobile clients. The database is MySQL `loopify`; clients never connect to it directly. Payments are simulations without card numbers, CVVs or real payment credentials.

The initial repository inspection is recorded in [project-status.md](project-status.md). The editable [ERD](diagrams/erd.drawio) contains a complete master and eight module pages. The data dictionary and relationships below are generated from the same design model as the ERD. See the [database implementation guide](../database/README.md) for migrations, commands, configuration and verified behavior.

The local schema now contains 26 application tables plus Flyway history, with 45 foreign keys and 80 enforced CHECK constraints. V1 creates the schema and V2 seeds USER/ADMIN roles, without user accounts. Credentials are external, Flyway owns schema changes, and Hibernate uses validation. Seven real-MySQL integration tests cover the executable schema contract and important database guards. Runtime services and JPA mappings are not yet implemented.

The supplied handover ended at section 18, item 9 (Relationships). This document covers all available requirements, including constraints, workflows, concurrency and implementation guidance. It does not assume requirements from missing text.

## Database objectives

- Normalize account, marketplace, negotiation and messaging data to practical third normal form.
- Preserve purchase evidence independently of later profile, listing or address edits.
- Prevent two buyers from paying for the same unique item.
- Keep permissions, private data and workflow transitions under backend control.
- Support indexed browsing, buyer/seller history, moderation and interview-ready explanations.

## System requirements and confirmed scope

Guests browse public active, visible listings. Registered users can buy and sell with one account; USER and ADMIN are authorization roles rather than buyer/seller account types. Admin functionality is exposed in the web UI and protected by API authorization.

On 13 December 2026 the project owner confirmed: single-item listings; multi-seller carts split into one order and simulated payment per seller; accepted offers valid for 24 hours without reserving the item; 15-minute checkout reservations; courier delivery and self-pickup.

The model retains all 25 named baseline entities and adds `user_roles` for a meaningful total of 26. No extra conversation-participant table is needed for two-party listing enquiries. There is no inventory quantity, real payment gateway, tax, discount, escrow, payout, partial refund or group-chat subsystem. These would require explicit future design changes.

## Database conventions

| Concern | Design |
|---|---|
| Engine / encoding | InnoDB, utf8mb4. Select a MySQL 8-compatible collation after confirming local server version; MySQL 8.0.16+ is the minimum design target for enforced CHECK constraints. |
| Names | Plural snake_case tables; snake_case columns; `pk_<table>`, `fk_<child>_<column>`, `uq_<table>_<columns>`, `ix_<table>_<columns>`, `ck_<table>_<rule>` constraint naming, shortened deterministically to MySQL's identifier limit. |
| IDs | Signed BIGINT AUTO_INCREMENT PKs. All FK types match. Serialize IDs as decimal strings in web/mobile JSON to avoid JavaScript integer precision loss. |
| UUIDs | BINARY(16), consistent standard byte order, not text; scope idempotency keys to authenticated owner. |
| Strings | utf8mb4; canonical lowercase email with case-insensitive unique comparison. Stable codes are uppercase ASCII; use case-sensitive comparison for codes, storage keys, references and dedupe keys. |
| Money | DECIMAL(12,2), Java BigDecimal, MYR only; validate scale at API boundary. Reject rather than silently round excess precision. Return decimal amounts as strings to clients. |
| Time | UTC DATETIME(6); database connection and application both use UTC. Clients format using local timezone. Explicit application maintenance of updated_at, no implicit ON UPDATE behavior. |
| Status | VARCHAR(24) plus named CHECK constraints for the listed values; Java enums mapped as strings. This is easier to evolve through Flyway than native MySQL ENUM or enum ordinals. |
| Defaults | Only documented defaults; NULL means absent, never empty sentinel strings or zero IDs. |
| Versions | BIGINT version starting at 0, incremented by JPA @Version on mutable workflow aggregates. Bulk updates must participate in version checks. |
| History | Orders, items, payment attempts, status events, offers and audit records are retained. Deactivate users and soft-remove listings rather than hard deleting referenced identities. |
| FKs | ON UPDATE RESTRICT everywhere. Deletion actions are listed individually below. CASCADE is limited to disposable associations and session data. |

DATETIME values, enum domains and row-local checks are implemented in the versioned SQL migrations. CHECK rules cover row-local invariants; cross-table and time-dependent business rules require service transactions. An FK alone does not verify participant identity, matching seller, eligibility or accepted-offer validity. The SQL additionally enforces coupled address/reservation/status timestamps, message/review length bounds, fulfilment chronology and nonnegative lock versions.

## Design decisions

Each row records alternatives, the recommendation, its reason, schema impact and implementation impact. Owner-confirmed workflows are identified above; remaining choices are design recommendations for this portfolio scope.

| Decision | Alternatives | Recommendation and reason | Schema impact | Future implementation |
|---|---|---|---|---|
| Listing stock | Single item / quantity inventory | Single item fits unique preloved goods and is confirmed. | No quantity fields or stock ledger. | Lock listing before reservation or sale. |
| Buyer/seller identities | Separate accounts / roles / same user | Same user buys and sells; roles grant authorization only. | Both order participants reference users. | Listing ownership and order participation determine actions. |
| Role cardinality | One role FK / many-to-many | USER plus optional ADMIN avoids replacing ordinary capabilities on promotion. | Add user_roles with unique user/role pair. | Provision USER by default and explicitly grant/revoke ADMIN. |
| Cart and orders | One seller only / multi-seller order / split orders | Multi-seller cart with per-seller orders keeps fulfilment and refunds independent; confirmed. | orders has buyer_id, seller_id and checkout_key. | One atomic checkout transaction creates all orders; each order paid independently. |
| Idempotent checkout | No key / checkout table / scoped key on orders | Keep scoped checkout UUID and request hash on each seller order; no otherwise empty checkout entity. | Unique buyer/checkout/seller; fingerprint column. | Lock involved users in ID order before replay lookup; buyer row serializes retries. Same key and hash returns original orders; different hash returns conflict. |
| Reservation | On cart / on offer acceptance / on checkout | Checkout-only reservation for 15 minutes; confirmed. | Listing reservation owner/deadline and order payment_due_at. | Deadline checks plus scheduled cleanup use identical locks. Cart and accepted offers are not availability guarantees. |
| Offer expiry | Indefinite / timed / reservation | Accepted offer lasts 24 hours without reservation; confirmed. Initial and counter proposals also default to 24 hours. | expires_at, accepted_at, version. | Expiry worker plus synchronous expiry checks; accepting requires still-available listing. |
| Offer history | Overwrite / new offer per counter / append events | One mutable negotiation thread plus immutable event sequence preserves context. | offers and offer_history. | Only the opposite participant can accept/reject/counter; proposer can withdraw. |
| Offer reuse | Reuse after abandoned checkout / consume once | Consume once at checkout so accepted price cannot fund two orders. | Unique nullable order_items.offer_id; CONSUMED event. | Expired/cancelled order does not revive the offer. New negotiation can start after terminal thread. |
| Payment attempts | One mutable payment / attempt records | Multiple immutable attempts with narrowly controlled terminal updates preserve failures. | payments attempt_no, request_key and generated success guard. | Order lock serializes retries and success. Never revive a failed attempt. |
| Refunds | None / full / partial ledger | Full simulated refunds support cancellation without introducing real settlement. | Refund status on the successful attempt; order refund states. | Retry failed simulation against same successful attempt; never erase original success. |
| Fulfilment | Courier only / pickup only / both | Both, confirmed; one method for every item in a seller order. | Listing method flags; order method; one delivery record. | Reject incompatible mixed-method selections and ask client to adjust selection. No silent order regrouping. |
| Shipping fee | Seller flat fee / per-item / live quotation | Per-listing courier fee summed per seller order gives deterministic local simulation. | listings.courier_fee; frozen orders.shipping_fee. | Show fee and total before confirmation; pickup fee is zero. Confirm this pricing policy before implementing checkout UI. |
| Address snapshots | Live address FK / independent copy | Explicit immutable courier columns on orders preserve delivery evidence. | No order-to-address FK. | Verify address ownership before copying; private fields never enter public listing/profile DTOs. |
| Item/user snapshots | Live joins / snapshot copies | Freeze title, image key, condition, price and participant display names for history. | order_items snapshots and order name snapshots. | Keep referenced media while order history needs it. Snapshot duplication is deliberate historical denormalization. |
| Conversations | Free user pairs / listing pairs / group participants | One buyer/listing pair binds enquiry to an item; seller is derivable. | Unique listing_id/buyer_id; no redundant seller FK. | Listing seller cannot transfer. Enforce exact participants for HTTP and WebSocket. |
| Read state | Per-message flags / per-participant read cutoff | Two cutoff timestamps are sufficient for two participants. | conversations buyer_last_read_at/seller_last_read_at. | Update monotonically using server-bounded time; count messages from other sender after cutoff. |
| Review eligibility | Any user / item / completed order | Each participant reviews the counterpart once per completed seller order. | Unique order_id/reviewer_id. | Lock completed order and check exact pair, rating 1–5 and no self-review. |
| Categories | Flat / adjacency / closure table | Parent adjacency is adequate for a small curated hierarchy. | Nullable self-FK parent_id. | Detect cycles with serialized category mutations; deactivate referenced categories. |
| Views | One event per visit / aggregate recency | One row per signed-in user/listing plus approximate listing counter limits growth. | Unique pair and last_viewed_at. | Upsert, rate-limit counting, prune after 90 days; guest recency on client. |
| Deletion | Cascade all / retain history | Soft deactivate users and remove listings; restrict historic FKs. | deleted_at on users/listings; restrictive transaction FKs. | Physical purge is separate maintenance, never ordinary account deletion. |
| Moderation targets | Polymorphic target_id / explicit nullable FKs | Two explicit report target FKs plus XOR check preserves integrity. | reports user/listing target columns. | Admin role and decision transitions enforced in service with audit record. |
| Audit | Mutable logs / append-only | Append-only redacted administrative events. | audit_logs with historical resource reference. | Same transaction as admin mutation; restrict write paths and DB privileges. |
| Notifications | Payload as truth / FK to every source / advisory metadata | Durable user-facing records with dedupe key and advisory routing JSON avoid brittle generic FKs. | notifications recipient FK and payload JSON. | Refetch authorized domain data. Delivery is best effort in this scope; a transactional outbox is a future extension. |
| Locking | Optimistic only / pessimistic everywhere / hybrid | Optimistic edit conflicts plus pessimistic reservation/payment locks protect scarce items without locking every browse. | version fields and reservation pointer. | Use explicit transactional locks, bounded retry for deadlocks and state predicates. |
| Isolation | MySQL default / SERIALIZABLE / READ COMMITTED | Propose READ COMMITTED with explicit row locks and unique guards. Correctness does not rely on unlocked reads. | Supporting indexes and constraints. | Set explicitly in implementation after local server verification; use locking current reads for checkout. |
| Search/indexing | Index every column / measured composite indexes | Support concrete access paths and keyset pagination, then measure. | Composite browse/inbox/history indexes listed per entity. | EXPLAIN representative queries; add category+price index if needed; consider FULLTEXT. Avoid leading-wildcard scans at scale. |

## Workflow contracts

### Listing and reservation lifecycle

Allowed owner transitions are DRAFT → ACTIVE, ACTIVE → INACTIVE, INACTIVE → ACTIVE, and DRAFT/ACTIVE/INACTIVE → REMOVED. Activation requires a valid active category, valid price, a cover image and at least one fulfilment method. Moderation can independently hide any listing without rewriting its sale state.

Only checkout changes ACTIVE → RESERVED. Success changes RESERVED → SOLD and clears reservation fields. Unpaid cancellation/expiry releases only a reservation owned by that order; it returns the item to ACTIVE if owner/category/account/moderation still permit sale, otherwise INACTIVE or REMOVED. Release clears reservation fields atomically. No owner may edit price/fulfilment or remove the item while RESERVED; coordinate cancellation first. SOLD is terminal: refund never automatically makes it available. Any later resale is an explicitly new listing.

### Offer state transitions

PENDING or COUNTERED → COUNTERED, ACCEPTED, REJECTED, WITHDRAWN or EXPIRED. Only the participant opposite proposed_by_id accepts, rejects or counters; a counter changes proposed_by_id and resets proposal expiry. Only the proposer withdraws an outstanding proposal. An accepted offer can become CONSUMED or EXPIRED; its price is no longer editable. Rejection, withdrawal, expiration and consumption are terminal.

Both actor and listing availability are checked under lock. A buyer cannot negotiate their own listing. Multiple buyers may have accepted offers because acceptance does not reserve. Availability is resolved at checkout. If two accepted threads target the same buyer/item, service prevents their creation under the listing lock. A participant may send an optional note in offer_history. Only the history sequence is used to order changes reliably.

### Atomic multi-seller checkout

1. Authenticate an ACTIVE buyer; validate request size and canonical input before acquiring locks. Require one selected delivery method per seller and appropriate address or agreed pickup location. Server chooses a still-valid accepted offer for that buyer/listing if present; otherwise current asking price.
2. Begin one READ COMMITTED transaction. Resolve immutable seller IDs and lock all involved user rows (buyer and sellers) in ascending ID order. Look for existing orders by buyer/checkout_key; replay if fingerprint matches. Return a conflict on mismatched fingerprint, including concurrent requests that change seller selections. Keep expired/cancelled orders so idempotency is not lost.
3. Acquire listing locks in ascending ID order. Verify public availability, active seller, distinct buyer/seller, active category path, compatible fulfilment, no either-direction block and valid accepted-offer ownership. Use database current time once for deadlines. Also lock accepted offers in ID order. Any unavailable item fails the whole creation transaction; return item-specific conflicts.
4. Compute all prices with BigDecimal; create one PENDING_PAYMENT order per seller with immutable buyer/seller, address and item snapshots. Set each order's payment_due_at to now + 15 minutes. Consume applicable offers and append history. Insert every order item.
5. Set each listing's reserved_order_id and deadline to its new order. Clear the checked-out cart items only. Append initial order status events. Commit all seller orders together, then emit notifications/real-time events.

One seller's subsequent payment failure does not undo another seller's successful purchase. The checkout UI must make the separate order/payment results visible. Cart edits do not change existing orders. Listing row state is the authority for exclusivity: a global unique order_items.listing_id would incorrectly prevent resale after unpaid cancellation.

### Payments, cancellation and deadlines

PENDING_PAYMENT → PAID, CANCELLED or EXPIRED. PAID → FULFILLING or REFUND_PENDING. FULFILLING → COMPLETED. REFUND_PENDING → REFUNDED after successful simulation. COMPLETED, CANCELLED, EXPIRED and REFUNDED are terminal. A failed refund attempt leaves order REFUND_PENDING for retry. Cancellation of a PAID order is allowed only before fulfilment starts and requires full refund; no post-dispatch cancellation or returns workflow in this scope. Every status mutation appends order_status_history in the same transaction.

A payment attempt follows INITIATED → SUCCEEDED, FAILED or CANCELLED. Initiation requires a pending unexpired order; reuse request_key returns that attempt, including its original method and amount. A reused request key with different method is a conflict. Only one INITIATED attempt at a time is allowed by the order lock; a second different request while it is pending is a conflict. A new attempt number follows a failure, without extending the order deadline.

Payment result transaction locks the order, its listings in ID order, then the attempt. Success requires order still pending, deadline not reached, all reservations owned by this order and exact currency/amount match. One transaction sets payment SUCCEEDED, order PAID, listings SOLD (clearing reservations), creates PREPARING delivery and appends status history. Retrying success returns prior result without side effects. The stored generated successful_order_id with UNIQUE constraint independently prevents two successful attempts per order. Refund does not change payment_status from SUCCEEDED.

Expiry/cancellation locks order, listings in the same order, then any INITIATED payments; marks the order terminal, cancels those in-flight attempts and releases reservations in one transaction. A delayed success loses to committed expiry and must be rejected. Synchronous checks enforce the deadline even if the scheduler is late. If success wins before the deadline, the expiry worker observes PAID and does nothing. Use `now >= payment_due_at` consistently for expiration. A cleanup worker scans due pending orders in indexed batches; it never clears a reservation without locking/rechecking the owning order.

### Fulfilment and reviews

COURIER: PREPARING → SHIPPED → DELIVERED. Dispatch requires courier name, tracking number and shipped_at, moving the order PAID → FULFILLING. SELF_PICKUP: PREPARING → READY_FOR_PICKUP → COLLECTED, with ready_at and collection time. Courier-only fields stay NULL for pickup. The buyer's delivery/collection confirmation sets confirmed_at and completes the order; seller cannot submit that confirmation for the buyer. Status timestamps must be chronological. A permitted pre-fulfilment paid cancellation marks PREPARING delivery CANCELLED and initiates refund. Reviews require COMPLETED and are permanently associated with the buyer/seller pair; one review per participant per order.

## Integrity and concurrency responsibilities

Database-enforced rules are PKs, FKs, unique keys, generated success uniqueness, NOT NULL, and named CHECK constraints for enum values and documented row-local conditions. The future migration must translate every dictionary CHECK statement into DDL, including coupled reservation/address/refund fields. Indexes do not enforce cross-table business rules.

Services enforce state transitions, permissions, matching participants, item ownership, totals across order_items, offer expiry and eligibility. Listing seller/category may not be changed after first publication; seller identity is immutable always. Require at least one order item and verify its snapshots on creation. For notifications, audit JSON and historical resource references, resolve targets through authorized services rather than treating metadata as a permission grant.

Lock order for existing-order mutations: order → listings ascending → offers if needed → payments/delivery. Fresh checkout locks all involved users ascending → listings ascending → offers ascending, then inserts new orders that no other transaction can yet see. Offer negotiation locks listing → offer; no offer operation locks a previously visible order afterward. Profile/category/admin mutations must not hold user or category locks while waiting for order locks. Read and authorization checks must be repeated before committing where relevant; DB constraint failures are mapped to safe API conflicts. Deadlocks remain possible across maintenance flows: rollback and retry the whole idempotent transaction with a small bounded backoff. Never retry only its final statement.

Serialize account suspension/block creation versus concurrent checkout using the affected user rows in ascending ID order before listing locks. Checkout includes the buyer and all seller rows discovered from the request, then rechecks immutable seller identities after locking listings. All flows that create blocks, suspend users, create/negotiate offers or send messages use the same sorted-user discipline before locking domain rows. A transaction already committed before a new block/suspension is an existing transaction and remains fulfillable. An unlocked block lookup alone cannot serialize these actions.

## Privacy, retention and deletion

Only public profile fields and approximate listing location enter public APIs. Address snapshots, phone numbers, token digests and audit details are private. Store image keys, not image binaries; retain purchase cover media independently of listing galleries. Hash passwords using an adaptive Spring Security password encoder. High-entropy refresh tokens are stored only as SHA-256 digests; rotate and revoke families, enforce expiry, and use suitable secure storage on each client.

No live account-hard-delete endpoint is proposed. User deactivation invalidates sessions and disables new activity while retaining transactions. Soft-removed listings remain referenced by orders, offers and conversations. Disposable address/session/cart/favourite/view relationships may cascade only during a deliberate later purge; historic restrictive FKs prevent accidental removal. User blocks use restrictive FKs so their self-block CHECK remains compatible with MySQL; a deliberate purge must remove these associations explicitly. Listing views retain at most 90 days; notification and audit retention is an operational policy to define before deployment. No legal retention period is asserted for this local simulation.

## Normalization and derived data

roles/user_roles, listings/images, carts/items, orders/items and conversations/messages separate repeating relationships. Buyer/seller authorization is derived from ownership instead of duplicate account types. Conversation seller derives from immutable listing.seller_id; delivery method derives from order. Current rating average, seller totals, unread counts and dashboards are computed, avoiding inconsistent copies. listing view_count is an explicitly approximate cache. Order/address/name/item snapshots and offer event amounts are deliberate historical copies of facts at a point in time, not mutable duplicates.

## Implementation sequence and next-phase validation

1. Completed: inspected MySQL 26.10.0 and confirmed the existing loopify database had zero tables. Configured UTC JDBC/Hibernate handling and explicit utf8mb4 table defaults.
2. Completed: added Spring Boot Flyway starter and MySQL support, preserved local credentials in an ignored external configuration, and created V1/V2 migrations with role definitions only.
3. Completed: created tables before adding all 45 FKs, resolving the listing/order reservation cycle without disabling integrity checks. Added generated successful-payment uniqueness and 80 CHECK constraints.
4. Completed: set Hibernate to validate and disabled automatic baseline/clean and competing SQL initialization. The application context starts successfully against a newly migrated isolated MySQL schema. Future JPA mappings still need schema validation as they are introduced.
5. Completed: seven MySQL integration tests verify schema metadata, representative CHECK/UNIQUE violations, restrictive deletion, retained snapshots, payment-success uniqueness after refund and competing reservations. See the database guide for exact coverage.
6. Next phases: map enums/BigDecimal/UTC/version fields, repositories, services and DTOs. Test checkout/payment-expiry races, callbacks, changed idempotent requests, multi-seller rollback, consumed-offer reuse, eligible reviews, authorization, blocking, category cycles and WebSocket access when those services exist. Measure query plans with realistic data. No in-memory database is used to claim MySQL locking compatibility.

Regenerate dictionary and diagrams with `node docs/tools/build-database-design.cjs`. This deterministic script uses Node built-ins, validates the design model and writes only the two design artifacts. It creates no SQL and never connects to MySQL. The diagram uses native editable table/column cells and Crow's Foot connectors. Use the eight focused pages for practical reading; the complete master necessarily contains many cross-module edges. Open it using the VS Code Draw.io Integration extension. Structural validation does not establish visual routing quality or runtime business-rule correctness; inspect the diagram in the editor before implementing the schema.

The diagram is native editable Draw.io XML, generated locally without a desktop Draw.io dependency. Regenerating diagram documentation does not apply SQL or connect to MySQL.

### Artifact validation results

The generated master contains 26 tables, 246 columns and 45 foreign-key connectors. All nine pages pass XML parsing, unique cell IDs, root/parent/source/target reference checks, edge geometry checks, field containment and non-overlapping table bounds. Every displayed column agrees with its dictionary entry on name, MySQL type, nullability and key indicators; every connector agrees with the documented parent and relationship cardinality. Crow's Foot marker names were verified against the installed Draw.io Integration 1.24.0 assets. No rendered visual review or MySQL runtime testing is claimed.

Re-run structural and documentation checks on Windows with `powershell.exe -NoProfile -ExecutionPolicy Bypass -File docs/tools/validate-database-design.ps1`. The bypass applies only to that process and does not modify the machine's execution policy. Run the generator first when changing its source model. Runtime integration scenarios above remain future implementation work.

<!-- GENERATED DICTIONARY: run node docs/tools/build-database-design.cjs -->

## Entity overview

| Table | Module | Purpose |
|---|---|---|
| roles | Authentication and users | Authorization capabilities, independent of marketplace buyer/seller activity. |
| users | Authentication and users | One account can buy and sell; accounts are deactivated rather than removed. |
| user_roles | Authentication and users | Many-to-many authorization assignments; the justified 26th table. |
| addresses | Authentication and users | Editable address book; orders store independent snapshots. |
| refresh_tokens | Authentication and users | Rotating, revocable sessions for web and mobile. |
| categories | Marketplace and listings | Optional parent hierarchy of active or inactive listing categories. |
| listings | Marketplace and listings | One unique preloved item per listing; checkout takes exclusive possession temporarily. |
| listing_images | Marketplace and listings | Ordered listing images; position zero is the cover image. |
| favourites | Marketplace and listings | One saved listing per user. |
| listing_views | Marketplace and listings | Bounded signed-in recently viewed history, not an event per page refresh. |
| offers | Offers and carts | Negotiation thread between a listing owner and one buyer. |
| offer_history | Offers and carts | Append-only negotiation events including the initial proposal. |
| carts | Offers and carts | Persistent cart per account; no cart-level reservation. |
| cart_items | Offers and carts | Unique listing references; prices are recalculated at checkout. |
| orders | Orders, payments and delivery | One buyer and one seller per order, grouped by a checkout identifier. |
| order_items | Orders, payments and delivery | Immutable listing/title/cover/condition/price snapshots; quantity is always one. |
| payments | Orders, payments and delivery | Separate simulated payment attempts and full-refund progress; never card data. |
| deliveries | Orders, payments and delivery | At most one delivery/pickup record for each paid seller order. |
| order_status_history | Orders, payments and delivery | Append-only status history including initial order creation. |
| conversations | Conversations and messaging | Two-party listing enquiries: one conversation per listing and interested buyer. |
| messages | Conversations and messaging | Durable plain-text messages, delivered over authenticated WebSocket. |
| notifications | Reviews and notifications | Recipient-specific persistent notifications; clients refetch authorized resources. |
| reviews | Reviews and notifications | One review in each direction per completed seller order. |
| reports | Reports and moderation | Reports have an explicit FK target and an auditable administrator decision. |
| user_blocks | Reports and moderation | Directional blocking; either direction restricts new interactions. |
| audit_logs | Administrative audit logs | Append-only administrative audit trail; resource references survive resource changes. |

## Complete data dictionary, primary keys and unique constraints

Every table has one BIGINT AUTO_INCREMENT primary key `id`. All non-generated columns are writable only through authorized services. Defaults shown as “none” require an explicit application value, except nullable fields, which default to NULL. UK labels in the diagram indicate membership, not individual uniqueness. Index direction defaults to ASC; reverse traversal serves descending pagination.

### roles

Authorization capabilities, independent of marketplace buyer/seller activity.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| code | VARCHAR(32) | No | UK | none | Stable role code: USER or ADMIN. |
| description | VARCHAR(255) | No | — | none | Human-readable role purpose. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(code)`.

Secondary indexes: none beyond PK/unique and required FK indexes. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- CHECK code IN (USER, ADMIN).

### users

One account can buy and sell; accounts are deactivated rather than removed.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| email | VARCHAR(254) | No | UK | none | Trimmed, canonical lowercase login address; case-insensitive uniqueness. |
| password_hash | VARCHAR(255) | No | — | none | Adaptive password hash including algorithm identifier and salt; never plaintext. |
| display_name | VARCHAR(80) | No | — | none | Public display name; need not be unique. |
| phone | VARCHAR(32) | Yes | — | NULL | Private optional contact number. |
| avatar_url | VARCHAR(1024) | Yes | — | NULL | Managed profile media URL or storage key. |
| bio | TEXT | Yes | — | NULL | Optional public biography. |
| account_status | VARCHAR(24) | No | — | 'ACTIVE' | Allowed values: ACTIVE, SUSPENDED, DEACTIVATED. |
| deleted_at | DATETIME(6) | Yes | — | NULL | Soft deactivation instant; retained identity remains referenced. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |
| updated_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Last mutation instant in UTC; explicitly maintained by the application. |
| version | BIGINT | No | — | 0 | Optimistic lock counter, mapped with JPA @Version. |

Unique constraints: `(email)`.

Secondary indexes: `(account_status, created_at)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- Account status gates every privileged operation, including WebSocket authorization.

### user_roles

Many-to-many authorization assignments; the justified 26th table.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| user_id | BIGINT | No | FK, UK | none | Account receiving permission. |
| role_id | BIGINT | No | FK, UK | none | Assigned permission. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(user_id, role_id)`.

Secondary indexes: `(role_id, user_id)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- Registration grants USER; administrators additionally receive ADMIN. Server enforces permissions even though admin UI is web-only.

### addresses

Editable address book; orders store independent snapshots.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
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

Secondary indexes: `(user_id)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- No default-address flag in this version: checkout explicitly selects an address.

### refresh_tokens

Rotating, revocable sessions for web and mobile.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| user_id | BIGINT | No | FK | none | Session account. |
| token_hash | BINARY(32) | No | UK | none | SHA-256 digest of cryptographically random refresh token; raw token never persisted. |
| family_id | BINARY(16) | No | — | none | Random rotation-family identifier; revoke the family on reuse detection. |
| expires_at | DATETIME(6) | No | — | none | Absolute token expiry. |
| revoked_at | DATETIME(6) | Yes | — | NULL | Set on logout, rotation, compromise or suspension. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(token_hash)`.

Secondary indexes: `(user_id, revoked_at)`; `(family_id)`; `(expires_at)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- Lock token during rotation; revoke old token and insert replacement in one transaction. Retain revoked hashes through their expiry to detect reuse.

### categories

Optional parent hierarchy of active or inactive listing categories.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| parent_id | BIGINT | Yes | FK | NULL | Optional parent category; roots have no parent. |
| name | VARCHAR(100) | No | — | none | Display name. |
| slug | VARCHAR(120) | No | UK | none | Globally unique URL slug. |
| is_active | BOOLEAN | No | — | 1 | Inactive categories cannot receive new listings. |
| sort_order | INT | No | — | 0 | Nonnegative sibling display ordering. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |
| updated_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Last mutation instant in UTC; explicitly maintained by the application. |
| version | BIGINT | No | — | 0 | Optimistic lock counter, mapped with JPA @Version. |

Unique constraints: `(slug)`.

Secondary indexes: `(parent_id, is_active, sort_order)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- Service rejects self-parenting and ancestor cycles while holding a shared category-tree mutation lock. MySQL CHECK constraints cannot reference the AUTO_INCREMENT id column.

### listings

One unique preloved item per listing; checkout takes exclusive possession temporarily.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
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
| courier_fee | DECIMAL(12,2) | No | — | none | Nonnegative seller-set courier fee per listing; summed per seller order. |
| reserved_order_id | BIGINT | Yes | FK | NULL | Temporary order owner of reservation; reference added after orders during migration. |
| reservation_expires_at | DATETIME(6) | Yes | — | NULL | 15-minute checkout deadline, matching the pending order deadline. |
| view_count | BIGINT | No | — | 0 | Approximate aggregate view counter, independent of signed-in recency records. |
| sold_at | DATETIME(6) | Yes | — | NULL | Successful simulated payment instant. |
| deleted_at | DATETIME(6) | Yes | — | NULL | Soft removal instant; purchased listing remains retained. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |
| updated_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Last mutation instant in UTC; explicitly maintained by the application. |
| version | BIGINT | No | — | 0 | Optimistic lock counter, mapped with JPA @Version. |

Unique constraints: primary key only.

Secondary indexes: `(seller_id, listing_status, created_at, id)`; `(category_id, listing_status, moderation_status, created_at, id)`; `(listing_status, moderation_status, price, id)`; `(listing_status, moderation_status, created_at, id)`; `(reservation_expires_at)`; `(reserved_order_id)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- CHECK price > 0, courier_fee >= 0, view_count >= 0, currency = MYR and at least one fulfilment option.
- CHECK RESERVED requires reserved_order_id and reservation_expires_at; all other states require both NULL. Service verifies the order contains this listing.
- Consider FULLTEXT(title, description) after measuring search needs; not a replacement for category/price indexes.

### listing_images

Ordered listing images; position zero is the cover image.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| listing_id | BIGINT | No | FK, UK | none | Listing with these images. |
| storage_key | VARCHAR(512) | No | — | none | Managed immutable media key, not raw binary image. |
| position | INT | No | UK | none | Nonnegative display slot; zero is cover. |
| alt_text | VARCHAR(255) | Yes | — | NULL | Accessible image description. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(listing_id, position)`.

Secondary indexes: none beyond PK/unique and required FK indexes. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- CHECK position >= 0. Before activation require at least one image at position 0; service reorders transactionally. Snapshot media must survive deletion of this association.

### favourites

One saved listing per user.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| user_id | BIGINT | No | FK, UK | none | User saving the item. |
| listing_id | BIGINT | No | FK, UK | none | Saved listing. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(user_id, listing_id)`.

Secondary indexes: `(user_id, created_at, id)`; `(listing_id)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

### listing_views

Bounded signed-in recently viewed history, not an event per page refresh.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| user_id | BIGINT | No | FK, UK | none | Signed-in viewer. |
| listing_id | BIGINT | No | FK, UK | none | Viewed listing. |
| last_viewed_at | DATETIME(6) | No | — | none | Upsert timestamp for the user/listing pair. |
| view_count | INT | No | — | 1 | Number of rate-limited views for this pair. |

Unique constraints: `(user_id, listing_id)`.

Secondary indexes: `(user_id, last_viewed_at, id)`; `(listing_id)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- CHECK view_count > 0. Prune records older than 90 days; rate-limit aggregate counting. Guest recency stays client-local.

### offers

Negotiation thread between a listing owner and one buyer.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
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

Secondary indexes: `(buyer_id, offer_status, updated_at)`; `(listing_id, buyer_id, offer_status)`; `(offer_status, expires_at)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- CHECK current_amount > 0. Service verifies participants and buyer <> seller, and allows at most one nonterminal thread for a listing/buyer under a listing lock.
- Acceptance extends validity to 24 hours from acceptance and does not reserve. Accepted amount is frozen. Checkout claims it under lock; CONSUMED is terminal even if that order expires.

### offer_history

Append-only negotiation events including the initial proposal.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| offer_id | BIGINT | No | FK, UK | none | Negotiation thread. |
| actor_id | BIGINT | Yes | FK | NULL | Participant acting; NULL for scheduled expiration. |
| sequence_no | INT | No | UK | none | Positive per-offer sequence number. |
| event_type | VARCHAR(24) | No | — | none | Allowed values: PROPOSED, COUNTERED, ACCEPTED, REJECTED, WITHDRAWN, EXPIRED, CONSUMED. |
| amount | DECIMAL(12,2) | No | — | none | Current offer amount after the event. |
| note | VARCHAR(500) | Yes | — | NULL | Optional negotiation message. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(offer_id, sequence_no)`.

Secondary indexes: none beyond PK/unique and required FK indexes. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- Append in the same transaction as the offer mutation. CHECK sequence_no > 0 and amount > 0.

### carts

Persistent cart per account; no cart-level reservation.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| user_id | BIGINT | No | FK, UK | none | Cart owner. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |
| updated_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Last mutation instant in UTC; explicitly maintained by the application. |
| version | BIGINT | No | — | 0 | Optimistic lock counter, mapped with JPA @Version. |

Unique constraints: `(user_id)`.

Secondary indexes: none beyond PK/unique and required FK indexes. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

### cart_items

Unique listing references; prices are recalculated at checkout.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| cart_id | BIGINT | No | FK, UK | none | Containing cart. |
| listing_id | BIGINT | No | FK, UK | none | Desired unique item. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(cart_id, listing_id)`.

Secondary indexes: `(listing_id)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- No quantity or client price column. Service rejects self-purchases; sold items may remain visible as unavailable until removed. Accepted offers are selected by backend at checkout.

### orders

One buyer and one seller per order, grouped by a checkout identifier.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| checkout_key | BINARY(16) | No | UK | none | Client-generated UUID idempotency key, scoped to authenticated buyer; reused retries must have identical request data. |
| checkout_fingerprint | BINARY(32) | No | — | none | SHA-256 of canonical validated request (listing IDs, fulfilment selections and address IDs); detects key reuse with different input. |
| buyer_id | BIGINT | No | FK, UK | none | Purchasing account. |
| seller_id | BIGINT | No | FK, UK | none | Selling account. |
| buyer_name_snapshot | VARCHAR(100) | No | — | none | Buyer display name at checkout. |
| seller_name_snapshot | VARCHAR(100) | No | — | none | Seller display name at checkout. |
| order_status | VARCHAR(24) | No | — | 'PENDING_PAYMENT' | Allowed values: PENDING_PAYMENT, PAID, FULFILLING, COMPLETED, CANCELLED, EXPIRED, REFUND_PENDING, REFUNDED. |
| currency | CHAR(3) | No | — | 'MYR' | Currency for every order amount. |
| subtotal | DECIMAL(12,2) | No | — | none | Sum of immutable item unit prices. |
| shipping_fee | DECIMAL(12,2) | No | — | none | Sum of courier fees, or zero for pickup. |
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

Secondary indexes: `(buyer_id, created_at, id)`; `(seller_id, order_status, created_at, id)`; `(order_status, payment_due_at)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- CHECK buyer_id <> seller_id; subtotal > 0; shipping_fee >= 0; total_amount = subtotal + shipping_fee; currency = MYR.
- CHECK COURIER requires all address fields except line2 and no pickup_location; SELF_PICKUP requires pickup_location, zero shipping and NULL address fields.
- All seller orders in one checkout are created atomically; payments and subsequent cancellations are independent per seller. No FK to mutable address book.

### order_items

Immutable listing/title/cover/condition/price snapshots; quantity is always one.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| order_id | BIGINT | No | FK, UK | none | Owning seller order. |
| listing_id | BIGINT | No | FK, UK | none | Original retained listing. |
| offer_id | BIGINT | Yes | FK, UK | NULL | Accepted offer consumed for this item; NULL means asking price. |
| title_snapshot | VARCHAR(160) | No | — | none | Listing title at purchase. |
| image_key_snapshot | VARCHAR(512) | No | — | none | Cover media key retained for order history. |
| condition_snapshot | VARCHAR(24) | No | — | none | Allowed values: BRAND_NEW, LIKE_NEW, GOOD, FAIR, POOR. |
| unit_price | DECIMAL(12,2) | No | — | none | Actual asking or accepted price, frozen at checkout. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(order_id, listing_id)`; `(offer_id)`.

Secondary indexes: `(listing_id)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- CHECK unit_price > 0. Service verifies listing.seller_id = order.seller_id and accepted offer matches buyer/listing and has not expired.
- Do not make listing_id globally unique: cancelled/expired orders must permit later resale. The locked listing state prevents two paid purchases.

### payments

Separate simulated payment attempts and full-refund progress; never card data.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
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

Secondary indexes: `(order_id, payment_status)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- CHECK amount > 0, attempt_no > 0, currency = MYR; refund_status <> NONE requires payment_status = SUCCEEDED.
- successful_order_id is generated, not a separately writable FK. Successful payment remains SUCCEEDED after refund, preserving its uniqueness guard.
- Order row lock serializes initiation/result/refund and prevents multiple in-flight attempts. Failed attempts can retry until payment_due_at. Full refunds only; no partial-refund ledger in this version.

### deliveries

At most one delivery/pickup record for each paid seller order.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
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

Secondary indexes: `(delivery_status, updated_at)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- Method lives on orders; service enforces courier vs pickup transitions and prevents seller-only completion. No second mutable copy of address.

### order_status_history

Append-only status history including initial order creation.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| order_id | BIGINT | No | FK, UK | none | Order that changed. |
| actor_id | BIGINT | Yes | FK | NULL | User/admin; NULL for scheduled/payment processing actions. |
| sequence_no | INT | No | UK | none | Positive ordered event number. |
| from_status | VARCHAR(24) | Yes | — | NULL | Previous order_status value; NULL only for initial event. |
| to_status | VARCHAR(24) | No | — | none | Allowed values: PENDING_PAYMENT, PAID, FULFILLING, COMPLETED, CANCELLED, EXPIRED, REFUND_PENDING, REFUNDED. |
| reason | VARCHAR(500) | Yes | — | NULL | Safe human-readable transition reason. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(order_id, sequence_no)`.

Secondary indexes: none beyond PK/unique and required FK indexes. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- CHECK sequence_no > 0 and from_status is NULL or an allowed order status. Insert with parent status mutation in the same transaction.

### conversations

Two-party listing enquiries: one conversation per listing and interested buyer.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| listing_id | BIGINT | No | FK, UK | none | Listing context; seller identity follows the immutable listing seller. |
| buyer_id | BIGINT | No | FK, UK | none | Interested buyer, distinct from seller. |
| buyer_last_read_at | DATETIME(6) | Yes | — | NULL | Timestamp through which buyer read messages. |
| seller_last_read_at | DATETIME(6) | Yes | — | NULL | Timestamp through which seller read messages. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |
| updated_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Last mutation instant in UTC; explicitly maintained by the application. |

Unique constraints: `(listing_id, buyer_id)`.

Secondary indexes: `(buyer_id, updated_at)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- No conversation_participants table: group chat is out of scope. Listing ownership cannot transfer. Seller inbox joins listings through seller_id. Read cutoffs move monotonically and never beyond server time.

### messages

Durable plain-text messages, delivered over authenticated WebSocket.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| conversation_id | BIGINT | No | FK | none | Private conversation. |
| sender_id | BIGINT | No | FK, UK | none | Must be one of the two conversation participants. |
| client_message_key | BINARY(16) | No | UK | none | Client UUID for safe send retries, scoped to sender. |
| body | TEXT | No | — | none | Plain text, 1–5000 characters, escaped when rendered. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(sender_id, client_message_key)`.

Secondary indexes: `(conversation_id, created_at, id)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- Count unread other-party messages with created_at > participant cutoff. Server-generated timestamps and server-bounded read receipts; duplicate resend returns the original message.

### notifications

Recipient-specific persistent notifications; clients refetch authorized resources.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| user_id | BIGINT | No | FK, UK | none | Recipient. |
| notification_type | VARCHAR(24) | No | — | none | Allowed values: MESSAGE, OFFER, ORDER, PAYMENT, DELIVERY, REVIEW, ADMIN. |
| dedupe_key | VARCHAR(160) | No | UK | none | Stable business-event key, including source ID and version/sequence. |
| title | VARCHAR(160) | No | — | none | Display heading. |
| body | VARCHAR(500) | No | — | none | Safe summary without secrets. |
| payload | JSON | Yes | — | NULL | Small routing metadata; advisory IDs are not relational FKs, never an authority or canonical business data. |
| read_at | DATETIME(6) | Yes | — | NULL | NULL means unread. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(user_id, dedupe_key)`.

Secondary indexes: `(user_id, read_at, created_at, id)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- Notification payload is deliberately not polymorphic relational ownership. Dispatch after commit; reconcile missing notifications from durable domain histories. Reliable outbox delivery is a future extension.

### reviews

One review in each direction per completed seller order.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| order_id | BIGINT | No | FK, UK | none | Eligible completed order. |
| reviewer_id | BIGINT | No | FK, UK | none | Buyer or seller writing the review. |
| reviewee_id | BIGINT | No | FK | none | The other transaction participant. |
| rating | TINYINT | No | — | none | Integer from 1 to 5. |
| comment | TEXT | Yes | — | NULL | Optional review text; maximum 2000 characters enforced by service. |
| moderation_status | VARCHAR(24) | No | — | 'VISIBLE' | Allowed values: VISIBLE, HIDDEN. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(order_id, reviewer_id)`.

Secondary indexes: `(reviewee_id, moderation_status, created_at)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- CHECK rating BETWEEN 1 AND 5 and reviewer_id <> reviewee_id. Lock order; require COMPLETED and exact buyer/seller pair. Average visible ratings is derived, not stored on users.

### reports

Reports have an explicit FK target and an auditable administrator decision.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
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

Secondary indexes: `(report_status, created_at, id)`; `(reporter_id, created_at)`; `(reported_user_id)`; `(reported_listing_id)`; `(assigned_admin_id)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- CHECK exactly one of reported_user_id / reported_listing_id is non-NULL; reported_user_id must differ from reporter_id. Service rejects reporting own listings and verifies resolution state fields.

### user_blocks

Directional blocking; either direction restricts new interactions.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| blocker_id | BIGINT | No | FK, UK | none | User initiating the block. |
| blocked_id | BIGINT | No | FK, UK | none | Blocked account. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: `(blocker_id, blocked_id)`.

Secondary indexes: `(blocked_id, blocker_id)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- CHECK blocker_id <> blocked_id. Either-direction block rejects new messages, offers and checkout. Existing order fulfilment, transaction access and reporting remain available; historic conversations remain readable.

### audit_logs

Append-only administrative audit trail; resource references survive resource changes.

| Column | MySQL type | Nullable | Keys | Default | Meaning |
|---|---|---|---|---|---|
| id | BIGINT | No | PK | AUTO_INCREMENT | Surrogate identity; generated by AUTO_INCREMENT. |
| actor_id | BIGINT | Yes | FK | NULL | Administrator; NULL only for system maintenance. |
| action_code | VARCHAR(80) | No | — | none | Stable operation name, such as USER_SUSPENDED. |
| resource_type | VARCHAR(64) | No | — | none | Audited entity type. |
| resource_id | BIGINT | Yes | — | NULL | Historical resource ID, deliberately no polymorphic FK. |
| details | JSON | Yes | — | NULL | Redacted change summary; no passwords, tokens or unnecessary address data. |
| correlation_id | BINARY(16) | Yes | — | NULL | Request correlation UUID. |
| created_at | DATETIME(6) | No | — | CURRENT_TIMESTAMP(6) | Creation instant in UTC. |

Unique constraints: primary key only.

Secondary indexes: `(actor_id, created_at)`; `(resource_type, resource_id, created_at)`; `(created_at)`. Every FK needs a leftmost supporting index; add a nonredundant single-column index during migration if no listed index starts with it.

- Write with the administrative mutation transaction. Application credentials must not allow ordinary endpoints to edit/delete logs. Historical resource IDs are documentary, never permission grants.

## Foreign keys, relationships and deletion rules

All references target the parent `id`, with ON UPDATE RESTRICT. Each child has exactly one parent unless marked nullable (zero or one). A parent may have zero children; unique single-column FKs limit that to zero or one. No requirement for at least one child is implied by an FK.

| Child FK | Parent | Parents per child | Children per parent | ON DELETE |
|---|---|---|---|---|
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

`payments.successful_order_id` is a generated uniqueness guard derived from order_id, not an additional relationship. Audit resource IDs and notification metadata are explicitly nonrelational references. The master ERD includes every FK above, including self and circular references. Module pages repeat complete entities for context and omit only relationships to entities outside the page.
