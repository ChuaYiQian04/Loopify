# Loopify API reference

[Project overview](../README.md) · [Local setup](local-setup.md) · [Backend source](../backend/src/main/java/backend/)

The local API runs at `http://localhost:8082/api`. Paths below are relative to that address. Requests use JSON unless a route specifies multipart form data.

| Task | Reference |
| --- | --- |
| Start a session | [Mobile and API clients](#authentication) · [Website](#browser-sessions) |
| Browse or sell | [Public listings](#public-marketplace) · [Accounts and listings](#member-accounts-and-listings) |
| Negotiate and buy | [Messages and offers](#conversations-and-offers) · [Checkout](#cart-checkout-and-orders) · [Payments](#simulated-payments) |
| Follow activity | [Notifications and WebSocket](#notifications-and-live-updates) · [Reports and moderation](#reporting-and-administration) |
| Diagnose a request | [Response codes](#common-responses) |

## First request

This public query lists books by price, lowest first.

```sh
curl "http://localhost:8082/api/listings?category=books&sort=1"
```

An empty `items` array is normal before anyone publishes a matching listing. On Windows PowerShell, use `curl.exe` for curl examples.

## Authentication

### Account permissions

| Operation | Guest | Customer | Administrator |
| --- | --- | --- | --- |
| Browse public listings and categories | Yes | Yes | Yes |
| Read own profile and login methods | No | Yes | Yes |
| Manage own password and linked Google account | No | Yes | Yes |
| Manage addresses, listings, cart, orders, messages and reports | No | Yes | No |
| Open the dashboard and manage marketplace records | No | No | Yes |

Customers sign in on the website or mobile app. Administrators use the website. A protected route returns `401` when the session is missing or expired and `403` when the signed-in role lacks permission. A private record owned by someone else can return `404`.

### Mobile and other API clients

Use `Content-Type: application/json` for the following requests.

1. Send `POST /auth/register` with a unique email, display name and password. A successful registration returns a profile and HTTP 201.
2. Send `POST /auth/login` with the same email and password. Save the returned `accessToken` and `refreshToken`.
3. Call `GET /users/me` with `Authorization: Bearer <accessToken>`. Use this header on protected endpoints.
4. To renew a session, send only the current refresh token to `POST /auth/refresh`. Replace both tokens with the new pair. Reusing an old refresh token can revoke the session.
5. Send the latest refresh token to `POST /auth/logout` to end the session.

**Registration body**

```json
{
  "displayName": "Alex",
  "email": "alex@example.org",
  "password": "example passphrase"
}
```

**Login body**

```json
{
  "email": "alex@example.org",
  "password": "example passphrase"
}
```

**Refresh or logout body**

```json
{
  "refreshToken": "<current refreshToken>"
}
```

| Method | Path | Behaviour |
| --- | --- | --- |
| POST | `/auth/register` | Create a member account. Display names allow up to 80 characters. Passwords require 12–72 characters and at most 72 UTF-8 bytes. |
| POST | `/auth/login` | Return `accessToken`, `refreshToken` and `expiresIn` in seconds. |
| GET | `/auth/providers` | Discover native Google sign-in settings. Returns `webClientId`, `androidEnabled` and `iosClientId`. |
| POST | `/auth/google` | Send a Google ID token in `credential`. Returns the same token pair as email login. Existing password accounts are never linked by email alone. |
| POST | `/auth/refresh` | Rotate the refresh token and issue a new access token. |
| POST | `/auth/logout` | Revoke the session and return 204. |
| POST | `/auth/forgot-password` | Send `email`. With mail configured, the API returns 202 regardless of whether the email has a password account. |
| POST | `/auth/reset-password` | Send `token` from the reset link fragment and a new `password`. Success consumes the link, revokes existing sessions and returns 204. |

The default access token lifetime is 15 minutes. Refresh sessions last up to 30 days. See the [authentication controller](../backend/src/main/java/backend/auth/controller/AuthController.java) and [recovery setup](local-setup.md#password-reset-emails).

### Browser sessions

All [browser authentication routes](../backend/src/main/java/backend/auth/controller/WebSessionController.java) require `X-Loopify-Web: 1`. Include credentials for cross-origin requests. The website keeps the access token in memory and sends it as a bearer token. The browser manages the rotating `loopify_refresh` cookie, scoped to `/api/auth/web` with `HttpOnly` and `SameSite=Strict`.

| Method | Path | Behaviour |
| --- | --- | --- |
| GET | `/auth/web/providers` | Return the public `googleClientId` or an empty string when disabled. |
| POST | `/auth/web/login` | Send email and password. Receive `accessToken`, `expiresIn` and a refresh cookie. |
| POST | `/auth/web/google` | Send the Google ID token in `credential`. Create or resume a Google account and issue the same browser session. |
| POST | `/auth/web/refresh` | Rotate the cookie and return a new access token. No request body is required. |
| POST | `/auth/web/logout` | Revoke the session and clear the cookie. No request body is required. |

## Public marketplace

These reads allow guests. Supply a bearer token for account-specific favourites and history.

| Method | Path | Behaviour |
| --- | --- | --- |
| GET | `/categories` | List active categories and subcategories. |
| GET | `/listings` | Return matching items, pagination, filter options and category counts. |
| GET | `/listings/{id}/photos` | Get the ordered photo keys for a listing. |
| GET | `/media/{key}` | Fetch a listing image subject to visibility and ownership checks. |
| GET | `/avatars/{key}` | Fetch a public profile photo. |
| GET | `/reviews/{userId}` | Get the average, count and ten most recent visible reviews across purchases and sales. |

[Listing queries](../backend/src/main/java/backend/marketplace/dto/request/ListingSearchRequest.java) accept the following parameters.

| Parameter | Meaning |
| --- | --- |
| `q`, `category`, `city`, `condition` | Keywords, category slug, city and condition label. |
| `min`, `max` | Price bounds in MYR. |
| `page`, `sort` | Pages start at 1 with up to 10 items per page. Default order is newest first. Use `1` for ascending price, `2` for descending price or `popular` for most viewed. |
| `listing`, `seller` | Filter by listing or seller ID. Seller queries also return a public profile when available. |
| `section`, `recent` | Use `Favourites` or `Recently viewed`. Guests can send up to 50 comma-separated listing IDs in `recent`. |

The website uses `/?listing={id}` and `/?seller={id}` for shareable links. It keeps guest history separate from account history. Views used for popularity exclude the seller and guest visits. Repeat visits within a minute do not increment the counter.

## Member accounts and listings

These endpoints require a customer account unless listed under [account permissions](#account-permissions) as shared with administrators. Updates that require a version or timestamp use the latest value returned by the API.

| Method | Path | Behaviour |
| --- | --- | --- |
| GET | `/users/me` | Read the signed-in user's profile and roles. |
| GET | `/users/me/google-linked` | Customer-only Google sign-in check. Both roles can use `/users/me/login-methods`. |
| GET | `/users/me/login-methods` | Return `hasPassword` and `googleLinked` for the signed-in customer or administrator. |
| POST | `/users/me/login-methods/set-password` | Send a new `password` and the linked Google ID token in `credential`. Only available without an existing password. |
| POST | `/users/me/login-methods/connect` | Send `currentPassword` and a verified Google `credential` matching the account email. A Google identity can belong to only one account. |
| POST | `/users/me/login-methods/disconnect` | Send `currentPassword` to remove Google and keep password access. |
| POST | `/users/me/password` | Send `currentPassword` and a new `password`. Success revokes all sessions and password reset links. |
| POST | `/users/me/delete` | Send `confirmation` set to `DELETE` and the current `password` or matching Google ID token in `credential`. Administrators and accounts with open orders or refunds cannot be deleted. The service removes profile details, saved addresses, cart and favourites, withdraws unsold listings, and retains transaction, messaging, review and moderation records. |
| PUT | `/users/me` | Multipart form with a JSON `profile` part and optional JPEG or PNG `avatar`. Include `version`. |
| GET | `/users/me/addresses` | List private delivery addresses. |
| POST | `/users/me/addresses` | Create a saved [address](../backend/src/main/java/backend/user/dto/request/AddressRequest.java). Keep postcodes as strings. |
| PUT | `/users/me/addresses/{id}` | Update an address with its last `updatedAt` in the body. |
| DELETE | `/users/me/addresses/{id}` | Send `updatedAt` as a query parameter. |
| GET | `/users/me/listings` | List the member's listings, including draft and inactive items. |
| POST | `/listings` | Send a multipart form with a JSON `listing` part and optional repeated `photos` parts. Returns the listing ID. |
| PUT | `/listings/{id}` | Use the same form with the current `version` and `retained` image keys in order. |
| DELETE | `/listings/{id}` | Remove a listing using its `version` query parameter. |
| PUT | `/listings/{id}/favourite` | Save a listing. |
| DELETE | `/listings/{id}/favourite` | Remove a saved listing. |
| POST | `/listings/{id}/views` | Record a signed-in view. |

A [listing](../backend/src/main/java/backend/listing/dto/request/ListingRequest.java) can be `DRAFT`, `ACTIVE` or `INACTIVE` when submitted. Save drafts without photos or add a cover to publish. The first image is the cover. Use up to six JPEG or PNG images, each at most 5 MB and 25 megapixels. The server re-encodes uploads as JPEGs. Published categories are fixed. Reserved and sold listings are read-only.

### Login method changes

For native Google verification, customers append `?mobile=true` to the connect or set-password endpoint. All successful login method changes return 204 and revoke every session and pending password reset link.

## Conversations and offers

| Method | Path | Behaviour |
| --- | --- | --- |
| POST | `/listings/{listing}/conversation` | Open a conversation with the seller and return its ID. |
| GET | `/conversations` | Load the inbox. |
| GET | `/conversations/{id}` | Get the latest 50 events. Pass a `before` timestamp to load older events. |
| POST | `/conversations/{id}/messages` | Send a UUID `key` and a message `body` of up to 5,000 characters. |
| PUT | `/conversations/{id}/read` | Mark messages read through the timestamp in `through`. |
| PUT | `/conversations/{id}/block` | Block the other participant. |
| DELETE | `/conversations/{id}/block` | Unblock the participant. |
| GET | `/users/me/blocks` | List blocked accounts. |
| GET | `/users/me/blocks/{other}` | Check whether you blocked this member. |
| PUT | `/users/me/blocks/{other}` | Block a member without starting a conversation. |
| DELETE | `/users/me/blocks/{other}` | Unblock by user ID. |
| POST | `/conversations/{id}/offers` | Send a proposal, counteroffer, acceptance, rejection or withdrawal. |

For a new [offer](../backend/src/main/java/backend/offer/dto/request/OfferRequest.java), send `{"action":"PROPOSE","amount":45.00}`. Later actions require `offerId` and `version`. Include a new `amount` for `COUNTER`. Omit it for `ACCEPT`, `REJECT` and `WITHDRAW`.

Each proposal or counteroffer gives the recipient 24 hours to respond. Acceptance starts a new 24-hour window for the agreed price. The item remains available until checkout. Blocking prevents new messages, offers and checkout between those accounts. Existing orders, conversation history and reporting remain accessible.

## Cart, checkout and orders

| Method | Path | Behaviour |
| --- | --- | --- |
| GET | `/cart` | Get current items, prices and versions. |
| PUT | `/cart/{listing}` | Add one listing to the cart. |
| DELETE | `/cart/{listing}` | Remove the listing. |
| POST | `/checkout` | Submit the selected items and one delivery choice per seller. |
| GET | `/orders` | List the buyer's purchases. |
| POST | `/orders/{id}/cancel` | Cancel an unpaid order and release its items. |
| GET | `/orders/sales` | List the seller's sales. |
| POST | `/orders/{id}/ship` | The seller provides `courier` and `tracking` for a courier order. |
| POST | `/orders/{id}/ready` | The seller marks a pickup order ready. |
| POST | `/orders/{id}/confirm` | The buyer confirms receipt or collection. |
| POST | `/orders/{id}/reviews` | Each participant can submit one final `rating` of 1–5 and an optional `comment` of up to 2,000 characters after completion. |

Example [checkout](../backend/src/main/java/backend/purchase/dto/request/CheckoutRequest.java) for self-pickup. Replace the IDs, price and version with current cart values. Generate a fresh UUID for each new checkout and reuse it only when retrying that same request.

```json
{
  "key": "9096ea11-3e67-4fc8-a31f-eda5c34a87e8",
  "items": [
    { "listingId": 12, "version": 1, "price": 45.00 }
  ],
  "deliveries": [
    { "sellerId": 7, "method": "SELF_PICKUP", "pickupLocation": "Library entrance" }
  ]
}
```

Include `offerId` when applying an agreed price. For `COURIER`, supply `addressId` and `addressUpdatedAt` instead of `pickupLocation`. The checkout reserves selected items together for 15 minutes. Each seller receives a separate order. Self-pickup is free. Courier delivery charges the highest fee once per seller. Items without a common delivery method require separate checkouts.

Cancellation and expiry release the items without restoring an agreed price used at checkout. Shipment and pickup readiness close the refund window. Sellers enter tracking information manually. After completion or cancellation, the seller loses access to recipient contact details, delivery addresses and pickup locations.

## Simulated payments

Only the buyer can operate these endpoints. All outcomes are simulated. No payment credentials or money change hands.

| Method | Path | Behaviour |
| --- | --- | --- |
| GET | `/orders/{id}/payments` | Get payment attempts and receipt references. |
| POST | `/orders/{id}/payments` | Start an attempt with a UUID `key` and `method` of `SIMULATED_CARD`, `SIMULATED_BANK` or `SIMULATED_WALLET`. |
| POST | `/orders/{id}/payments/{reference}/result` | Send `outcome` as `SUCCEEDED` or `FAILED`. |
| POST | `/orders/{id}/payments/{reference}/refund` | Request a full refund before fulfilment begins. |
| POST | `/orders/{id}/payments/{reference}/refund/result` | Submit the simulated refund `outcome` using the same choices. |

Reuse the payment key for a network retry. Use a new one after a decline. Success marks the listings sold and creates a delivery in preparation. Failed refunds remain pending for retry. Refunded items stay sold.

## Notifications and live updates

| Method | Path | Behaviour |
| --- | --- | --- |
| GET | `/notifications` | Fetch 20 recent alerts and the unread count. Pass the last ID as `before` for older alerts. |
| GET | `/notifications/unread` | Get the unread count. |
| POST | `/notifications/{id}/read` | Mark one notification read. |
| POST | `/notifications/read-all` | Mark all notifications read. |

Connect to `ws://localhost:8082/api/ws` with STOMP. Include `Authorization: Bearer <accessToken>` in the CONNECT frame. Subscribe to `/user/queue/inbox` and `/user/queue/notifications` for private refresh signals. Send mutations over HTTP. The [web client](../web/src/hooks/useInbox.ts) fetches updated data after events and on reconnect.

## Reporting and administration

| Method | Path | Behaviour |
| --- | --- | --- |
| POST | `/reports` | Report either a `userId` or a `listingId` with `reason` and `details`. Each reporter can have one pending case per target. |
| GET | `/reports` | View your own submissions and statuses. |

Administrators use the same `/auth/web/login`, refresh and logout routes as customers. The website checks `GET /users/me` and opens `/admin` for the ADMIN role. The backend enforces the role on each protected request. Administrators can sign in with linked Google accounts through `/auth/web/google` and recover configured passwords by email. They cannot sign in through mobile or access customer-only operations.

### Admin endpoints

These endpoints require an `ADMIN` bearer token.

| Method | Path | Behaviour |
| --- | --- | --- |
| GET | `/admin/overview` | Use `days=7` or `days=30`. Order dates follow Malaysian time. Paid totals include paid, fulfilling and completed orders. |
| GET | `/admin/records/{section}` | Use `users`, `listings`, `orders`, `payments` or `activity`. Filter by `q` and `status`. Pages start at 0 with 20 records each. |
| POST | `/admin/users/{id}` | Use `SUSPEND` or `REACTIVATE`. Suspension revokes sessions. Administrator accounts are protected. |
| POST | `/admin/listings/{id}` | Use `HIDE` or `RESTORE`. Restoring visibility still respects listing, seller and category status. |
| GET | `/admin/categories` | Include inactive categories. |
| POST | `/admin/categories` | Create a category with `name`, `active` and optional `parentId`. |
| PUT | `/admin/categories/{id}` | Update a category with its current `version`. Disabling a parent hides its descendants and their listings. |
| GET | `/admin/reports` | List cases available for moderation. |
| POST | `/admin/reports/{id}/decision` | Send `action`, `version` and a private `note` for final decisions. Claim a case before closing it. |

Account and listing actions require an [action, reason and version](../backend/src/main/java/backend/admin/dto/request/ModerationRequest.java). Moderators cannot decide their own reports. Only the assigned moderator can close a case. The server records changes in the audit log in the same transaction.

## Common responses

| Status | What to check |
| --- | --- |
| 400 | Check JSON field names, validation errors and reset link expiry. |
| 401 | Supply a valid access token or refresh the session with the current refresh token. |
| 403 | Check the role and permissions required for this resource. |
| 404 | Check the ID and whether the resource is still visible. |
| 409 | Reload the latest version or check for a duplicate email, unavailable item or conflicting operation. |
| 413 | Check photo sizes and the total multipart request size. |
| 429 | Wait before retrying a busy recovery service. |
| 503 | Check the optional email or Google configuration and provider availability. |
