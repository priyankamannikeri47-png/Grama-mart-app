# Grama Mart Firestore Security Specification

## Data Invariants
1. A user profile document `/users/{userId}` can only be created or read by its owner (`request.auth.uid == userId`) or an admin. Users cannot self-assign `role: "admin"` or mutate `uid`, `email`, `role`, or `createdAt`.
2. Customer PII (`/users/{userId}`, `/users/{userId}/addresses/{addressId}`) is strictly isolated to owner/admin.
3. A shopkeeper can only create products/offers for a shop they own (`get(/shops/{shopId}).data.ownerId == request.auth.uid`).
4. An order `/orders/{orderId}` can only be created with `customerId == request.auth.uid`, `status == "Pending"`, and a verified `shopOwnerId` matching the referenced shop document.
5. Order list/get queries strictly enforce `resource.data.customerId == request.auth.uid || resource.data.shopOwnerId == request.auth.uid || isAdmin()`.
6. Orders reaching terminal states (`Delivered` or `Rejected`) cannot be modified by non-admins.
7. Timestamps (`createdAt`, `updatedAt`) are strictly bound to `request.time`.
8. Contact messages `/messages/{messageId}` are isolated to `customerId`, `shopOwnerId`, or admin.

## Dirty Dozen Adversarial Payloads
1. Self-registering as admin: `POST /users/u1` with `{ role: "admin" }` → **DENIED**
2. Role escalation update: `PATCH /users/u1` with `{ role: "shopkeeper" }` → **DENIED**
3. Reading another customer's PII: `GET /users/u2` as `u1` → **DENIED**
4. Scraping all users: `LIST /users` as non-admin → **DENIED**
5. Creating a product inside another shopkeeper's store: `POST /products/p99` with `shopId: "other-shop"` → **DENIED**
6. Spoofing `ownerId` on product update: `PATCH /products/p1` with `ownerId: "u2"` → **DENIED**
7. Shadow field injection on order: `POST /orders/o1` with extra `{ isPaidByAdmin: true }` → **DENIED**
8. Spoofing `shopOwnerId` on order creation → **DENIED**
9. Reading another shopkeeper's orders via `LIST /orders` → **DENIED**
10. Modifying a `Delivered` order as shopkeeper → **DENIED**
11. Unverified email (`email_verified: false`) writing products/orders/profiles → **DENIED**
12. Poisoned 500-char doc ID (`isValidId`) or client-forged `createdAt` timestamp → **DENIED**
