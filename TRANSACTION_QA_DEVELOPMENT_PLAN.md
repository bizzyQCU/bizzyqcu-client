# BizzyQCU — Cross-Repository Transaction QA & Development Plan

**Scope:** End-to-end Buyer ↔ Seller ↔ Admin transaction lifecycle across `bizzyqcu-server` and `bizzyqcu-client`.  
**Goal:** Bring product approval, inventory sync, cart validation, checkout idempotency, PayMongo payments, order state transitions, cancellations, refunds/disputes, receipts, notifications, analytics, and audit trails up to production e-commerce reliability.

---

## 1. Cross-Repository Inspection Summary (`bizzyqcu-server` + `bizzyqcu-client`)

### 1.1 Database Schema Gaps (`bizzyqcu-server/prisma/schema.prisma`)
- **`OrderStatus` enum (`schema.prisma:55-63`)** only defines `PENDING_PAYMENT`, `PENDING_CONFIRMATION`, `PREPARING`, `READY_FOR_PICKUP`, `OUT_FOR_DELIVERY`, `COMPLETED`, `CANCELLED`. It lacks `REJECTED`, `EXPIRED`, and `FAILED`.
- **`PaymentStatus` enum (`schema.prisma:48-53`)** only defines `PENDING`, `PAID`, `FAILED`, `CANCELLED`. It lacks `REFUNDED`, `PARTIALLY_REFUNDED`, and `EXPIRED`.
- **`Store` model (`schema.prisma:156-180`)** has `approvalStatus` (`PENDING | VERIFIED | REJECTED`) **without a `rejectionReason` column**. `VerificationService.reviewStore` (`verification.service.ts:456-487`) records the store rejection reason only in `AuditLog`, making it invisible to sellers in `Dashboard.jsx`, `Settings.jsx`, and `PendingApprovalNotice.jsx`.
- **`Order` model (`schema.prisma:238-264`)** lacks:
  - Structured `buyerContactNumber` (client currently concatenates `"Buyer Contact: +63 ..."` into `deliveryNotes` in `CheckoutPage.jsx:271-272`)
  - `idempotencyKey` (to prevent duplicate order creation on retries/timeouts)
  - `cancellationReason`, `cancelledByRole`, `cancelledById`
  - `expiresAt` (for unpaid `PENDING_PAYMENT` order expiration & stock release)
  - Per-stage timestamps (`confirmedAt`, `preparingAt`, `readyAt`, `outForDeliveryAt`, `completedAt`, `cancelledAt`)
- **`PaymentTransaction` model (`schema.prisma:278-295`)** lacks `checkoutUrl`, `checkoutExpiresAt`, and `refundedAmount`.
- **Missing Relational Models:** No `OrderStatusHistory`, `RefundRequest`, or `Notification` models exist. `Complaint` (`schema.prisma:312-328`) is a generic support ticket with no financial reversal, PayMongo refund, or order-status side effects.

### 1.2 Catalog, Store & Cart Sync Gaps
- **`CatalogService.searchProducts` (`bizzyqcu-server/src/modules/marketplace/catalog.service.ts:51-58`)** omits `id` and `isOpen` from `store.select`, so closed stores' products cannot be reliably flagged or linked from catalog results.
- **Directory Truncation & Missing Stores Endpoint:** Client `StoresPage.jsx` / `MB_StoresPage.jsx` and `MarketPage.jsx` / `MB_MarketPage.jsx` derive directories from `GET /marketplace/products?limit=50`, hiding verified stores with zero listed products or items beyond index 50.
- **Storefront Filtering Gap:** `StoreService.getStoreById` (`store.service.ts:129-142`) filters `approvalStatus: "VERIFIED"` and `isAvailable: true` on the server, but client `StorePage.jsx` and `MB_StorePage.jsx` do not defensively filter `isAvailable` or `approvalStatus` and render `<VerifiedSeal />` unconditionally.
- **Cart Gaps (`bizzyqcu-server/src/modules/cart/cart.service.ts` & `bizzyqcu-client/src/lib/CartContext.jsx`):**
  - `CartService.getOrCreateCart` (`cart.service.ts:23-31`) omits `store.sellerProfile.isPaymongoVerified`, causing a race in `CheckoutPage.jsx:145-158` where `GCASH_PAYMONGO` briefly appears eligible before `getStore(sid)` resolves.
  - `CartService.updateQuantity` (`cart.service.ts:146-164`) checks `stockQuantity` but skips `product.isAvailable`, `product.approvalStatus`, and `store.isOpen`.
  - Client `CartContext.jsx:150-153` falls back `maxStock` to `99` when `stockQuantity === 0`, and `CartPage.jsx` / `MB_CartPage.jsx` leave the `+` button enabled and `"Proceed to checkout"` clickable on out-of-stock/closed-store items.
- **Seller Portal Access & Product Editing Gaps:**
  - Seller routes in `bizzyqcu-client/src/routes/index.jsx:153-190` are not wrapped in `<RequireAuth>` or verified-seller/tier guards, allowing direct URL access to `/seller/*/products` and `/seller/*/inventory` while pending/rejected.
  - `EditProduct.jsx` shows no re-verification warning even though `MarketplaceService.updateProduct` (`marketplace.service.ts:202-208`) unconditionally resets `approvalStatus` to `"PENDING"`.
  - PayMongo seller onboarding (`getSellerPaymongoStatus`, `onboardSellerPaymongo`) and admin PayMongo review (`reviewSellerPaymongo`) exist in `bizzyqcu-server` and `api.js` but have **0 UI callers**.

### 1.3 Checkout, PayMongo & Order State Machine Gaps
- **Cart-Wipe Bug (`CheckoutPage.jsx` + `OrdersService.createOrderFromCart` + `CheckoutSuccessPage.jsx`):**
  - `CheckoutPage.jsx:265-279` always sends `items: [...]`, so `OrdersService.createOrderFromCart` (`orders.service.ts:306`) always sets `isDirectCheckout = true` and skips server-side `cartItem.deleteMany` (`orders.service.ts:491, 556`).
  - Cart removal instead depends on `sessionStorage['bizzyqcu_pending_paymongo_items']` + `CheckoutSuccessPage.jsx:16-35`. When `isBuyNow` is `true` (or when multi-store PayMongo links open in `target="_blank"` with an empty `sessionStorage`), `CheckoutSuccessPage.jsx:31` calls `clearCheckedOut()` with no arguments and wipes unrelated checked items from the user's cart.
- **Duplicate Orders & No Payment Verification/Resume:**
  - `OrdersService.createOrder` (`orders.service.ts:294`) guards concurrency only with an in-memory `activeCheckouts` `Set` and has no persisted `idempotencyKey`.
  - `CheckoutSuccessPage.jsx` and `PaymentConfirmedPage.jsx` never verify `payment.status === "PAID"` with the server before rendering `"Payment confirmed."` and `"Total Paid"` (even for unpaid or `CASH` orders), while `PaymentPendingPage.jsx` is unreachable dead code.
  - `PaymentFailedPage.jsx` sends buyers back to `/checkout` (creating duplicate `PENDING_PAYMENT` orders), and `OrdersService.getUserOrders` / `getSellerOrders` / `getOrderById` omit `paymongoCheckoutId`, `paymongoPaymentIntentId`, and `checkoutUrl`—leaving buyers unable to resume or retry payment on an existing `PENDING_PAYMENT` / `FAILED` order.
  - No mechanism expires abandoned `PENDING_PAYMENT` orders to release reserved stock.
- **Cancellation, Paid-Order Deadlock & Audit Gaps:**
  - `OrdersService.updateStatus` (`orders.service.ts:692-697`) blocks `CANCELLED` on `PAID` orders for **all roles** (even `ADMIN`) with HTTP `409`, while `AdminService.resolveComplaint` (`admin.service.ts:244-302`) triggers no refund or order status change. Thus, a seller who runs out of stock on an already-paid GCash order cannot cancel/refund it.
  - Neither Buyer nor Seller records cancellation/rejection reasons.
  - `OrdersService` writes **zero** `AuditLog` entries (`src/utils/audit.ts` is currently used only by Admin verification, duplicate, and complaint services).

### 1.4 Support Crash, Refunds, Receipts, Notifications & Analytics Gaps
- **P0 Runtime Crash (`ContactAdmin.jsx:586`):** `ContactAdmin.jsx` renders `<ShieldCheck />` when `ticket.adminResolutionNote` exists, but `ShieldCheck` is not imported from `lucide-react` (`ContactAdmin.jsx:3-18`), crashing the Buyer *"My Support Tickets"* tab once an Admin replies.
- **No Refunds, Receipts, or Persistent Notifications:**
  - Refund requests are generic free-text complaints with no full/partial refund engine, no seller visibility, no PayMongo refund call, and a dead `"Return/Refund"` tab (`orderCategories.js:44-48`).
  - No printable/downloadable receipt or packing slip exists on either Buyer or Seller portals.
  - Notifications are derived client-side from current order status and `localStorage` read flags (overwriting past status transitions and missing chat messages, payment failures, verification results, and refund updates).
- **Analytics & Logs:**
  - `DashboardService.getSellerAnalytics` (`dashboard.service.ts:293-308, 435, 464`) fabricates `uniqueVisitors = Math.max(Math.round(orderCount * 13), 65)`, channel splits (`46% / 34% / 20%`), `marginPct: 40.0`, and `netRevenue: totalRevenue * 0.95`.
  - Client `ExportCsvModal.jsx:368-377` updates the export date header/filename without re-fetching analytics for the newly picked date range.
  - Client `pageAnalytics.js:39-73` seeds 323 synthetic baseline views in `localStorage`, and `src/subsystems/admin/api.js:262` calls `GET /admin/analytics/sales` without passing the `from`/`to`/`groupBy` params that `AnalyticsService.getSales` (`analytics.service.ts:99`) already supports.

---

## 2. Ordered Development Plan (Phases 1 → 10)

### Phase 1: P0 Crash & Critical Payment / Cart Integrity Hotfixes (Zero Schema Changes)
*Objective: Eliminate production crashes, false "Payment Confirmed" states, Cash "Total Paid" mislabeling, and unintended cart wipes immediately without waiting for DB migrations.*

- [x] **1.1 Fix `ContactAdmin.jsx` `ShieldCheck` Crash (`bizzyqcu-client`)**
  - **File:** `src/subsystems/admin/pages/ContactAdmin.jsx` (`lines 3-18, 586`)
  - **Change:** Import `ShieldCheck` from `lucide-react`.
  - **Verify:** Open `/marketplace/support` → *My Support Tickets* with a ticket that has `adminResolutionNote` populated; confirm zero `ReferenceError`.

- [ ] **1.2 Active Payment Verification & Honest Confirmation UI (`bizzyqcu-server` + `bizzyqcu-client`)** *(Deferred: PayMongo verify endpoint skipped for now; client `PaymentPendingPage` fallback and `PaymentConfirmedPage` honest UI/Cash `"Amount Due on Handover"` completed)*
  - **Server (`src/modules/orders/orders.routes.ts`, `orders.controller.ts`, `paymongo.service.ts`):**
    - Add `POST /api/v1/orders/:id/verify-payment` (`requireAuth`, buyer/seller/admin ownership check).
    - Fetch `/v2/checkout_sessions/:paymongoCheckoutId` from PayMongo when `payment.status === "PENDING"` and `paymongoCheckoutId` is present; if PayMongo reports `paid`, atomically run the same idempotent transaction as `handlePayMongoWebhook` (`PENDING_PAYMENT` → `PENDING_CONFIRMATION`, `payment.status` → `PAID`, `paidAt = new Date()`, `paymongoPaymentIntentId`). Return `{ verified: boolean, orderStatus, paymentStatus, order }`.
  - **Client (`src/subsystems/orders/api.js`, `CheckoutSuccessPage.jsx`, `PaymentPendingPage.jsx`, `PaymentConfirmedPage.jsx`):**
    - Add `verifyOrderPayment(orderIdOrNumber)` in `src/subsystems/orders/api.js`.
    - Update `CheckoutSuccessPage.jsx` to verify via `verifyOrderPayment` / `PaymentPendingPage.jsx` polling before routing to `/payment/confirmed`. If payment is still `PENDING`, keep the user on `/payment/pending` (`PaymentPendingPage.jsx`) with live polling + manual *"Re-check Payment"* button; if `FAILED` / `CANCELLED`, route to `/payment/failed`.
    - [x] Update `PaymentPendingPage.jsx:29-38` so missing `?order=` never falls back to `list[0]`.
    - [x] Update `PaymentConfirmedPage.jsx`:
      - Require `order` verification (`order.payment?.status === "PAID"` for `gcash`; `order.id` present for `cash`). If a user visits `/payment/confirmed` directly for an unpaid GCash order, display a neutral *"Payment Pending Confirmation"* state linking to `/orders/:id` instead of `"Payment confirmed."`.
      - Change `line 95` label dynamically: `"Amount Due on Handover"` when `isCash && order?.payment?.status !== "PAID"`, `"Total Paid"` only when `payment.status === "PAID"`.

- [x] **1.3 Eliminate Buy-Now & Multi-Store PayMongo Cart Wipes (`bizzyqcu-client` + `bizzyqcu-server`)**
  - **Server (`src/modules/orders/orders.validation.ts`, `orders.service.ts`):**
    - Add optional `cartItemIds: z.array(z.string().uuid()).optional()` to `createOrderSchema`. When `cartItemIds` is provided (regular cart checkout), delete **only** those `cartItemIds` inside `createOrderFromCart` (`lines 491, 556`) instead of wiping based on client `sessionStorage`.
  - **Client (`CheckoutPage.jsx`, `CheckoutSuccessPage.jsx`, `CartContext.jsx`):**
    - In `CheckoutPage.jsx`, pass `cartItemIds` when `!isBuyNow`, and stop calling `clearCheckedOut()` without arguments in `CheckoutSuccessPage.jsx` (`lines 27, 31, 34`). Store `PENDING_PAYMONGO_KEY` in `localStorage` scoped by `orderNumber` or rely on server `cartItemIds` deletion + `refreshCart()`.

- [x] **1.4 Fix Misleading Payment Status Colors (`bizzyqcu-client`)**
  - **Files:** `src/subsystems/marketplace/organization/pages/Orders.jsx` (`lines 335-343, 559`), `src/subsystems/admin/components/AuditLogTab.jsx` (`line 634`)
  - **Change:** Map `Paid` → emerald, `Pending` → amber, `Failed` / `Cancelled` → rose, `Refunded` / `Partially Refunded` → purple/slate across both table pills and detail modals.

---

### Phase 2: Additive Prisma Schema Migration (`bizzyqcu-server/prisma/schema.prisma`)
*Objective: Extend the database schema cleanly in one migration so all downstream lifecycle, cancellation, refund, notification, and audit features have first-class persistence.*

- [x] **2.1 Extend Enums**
  ```prisma
  enum OrderStatus {
    PENDING_PAYMENT
    PENDING_CONFIRMATION
    PREPARING
    READY_FOR_PICKUP
    OUT_FOR_DELIVERY
    COMPLETED
    CANCELLED
    REJECTED
    EXPIRED
    FAILED
  }

  enum PaymentStatus {
    PENDING
    PAID
    FAILED
    CANCELLED
    EXPIRED
    PARTIALLY_REFUNDED
    REFUNDED
  }

  enum RefundStatus {
    REQUESTED
    SELLER_APPROVED
    SELLER_REJECTED
    APPROVED
    REJECTED
    PROCESSED
  }

  enum RefundType {
    FULL
    PARTIAL
  }
  ```

- [x] **2.2 Extend Existing Models (`Store`, `Order`, `PaymentTransaction`)**
  - **`Store`:** add `rejectionReason String?`.
  - **`Order`:** add:
    - `buyerContactNumber String?`
    - `idempotencyKey String? @unique`
    - `cancellationReason String?`
    - `cancelledByRole UserRole?`
    - `cancelledById String?`
    - `expiresAt DateTime?`
    - `confirmedAt DateTime?`
    - `preparingAt DateTime?`
    - `readyAt DateTime?`
    - `outForDeliveryAt DateTime?`
    - `completedAt DateTime?`
    - `cancelledAt DateTime?`
    - Relations: `statusHistory OrderStatusHistory[]`, `refundRequests RefundRequest[]`, `notifications Notification[]`.
  - **`PaymentTransaction`:** add `checkoutUrl String?`, `checkoutExpiresAt DateTime?`, `refundedAmount Decimal @default(0) @db.Decimal(10, 2)`.

- [x] **2.3 Add New Models (`OrderStatusHistory`, `RefundRequest`, `Notification`)**
  ```prisma
  model OrderStatusHistory {
    id         String       @id @default(uuid())
    orderId    String
    order      Order        @relation(fields: [orderId], references: [id], onDelete: Cascade)
    fromStatus OrderStatus?
    toStatus   OrderStatus
    actorId    String?
    actorRole  UserRole?
    reason     String?
    createdAt  DateTime     @default(now())

    @@index([orderId, createdAt])
  }

  model RefundRequest {
    id              String       @id @default(uuid())
    orderId         String
    order           Order        @relation(fields: [orderId], references: [id], onDelete: Cascade)
    buyerId         String
    buyer           User         @relation("BuyerRefunds", fields: [buyerId], references: [id])
    storeId         String
    store           Store        @relation(fields: [storeId], references: [id])
    type            RefundType
    requestedAmount Decimal      @db.Decimal(10, 2)
    approvedAmount  Decimal?     @db.Decimal(10, 2)
    reasonCategory  String
    description     String
    evidenceUrls    String[]
    status          RefundStatus @default(REQUESTED)
    restoreStock    Boolean      @default(false)
    sellerNote      String?
    adminNote       String?
    paymongoRefundId String?     @unique
    resolvedById    String?
    resolvedAt      DateTime?
    createdAt       DateTime     @default(now())
    updatedAt       DateTime     @updatedAt

    @@index([orderId])
    @@index([storeId, status])
    @@index([buyerId, createdAt])
  }

  model Notification {
    id        String   @id @default(uuid())
    userId    String
    user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
    type      String   // ORDER_CREATED | PAYMENT_PAID | PAYMENT_FAILED | ORDER_STATUS | ORDER_CANCELLED | REFUND_UPDATE | ORDER_MESSAGE | VERIFICATION | LOW_STOCK
    title     String
    message   String
    link      String?
    orderId   String?
    order     Order?   @relation(fields: [orderId], references: [id], onDelete: SetNull)
    metadata  Json?
    isRead    Boolean  @default(false)
    readAt    DateTime?
    createdAt DateTime @default(now())

    @@index([userId, isRead, createdAt])
  }
  ```
- [x] **2.4 Run Migration & Regenerate Prisma Client:** Authored SQL migration `20261129010000_add_transaction_lifecycle_refunds_notifications`, regenerated Prisma Client (`prisma:generate`), and updated shared enum maps in `bizzyqcu-client/src/lib/constants.js` *(run `npx prisma migrate deploy` against the live Neon DB when connected)*.

---

### Phase 3: Product Approval, Store Governance, PayMongo Onboarding & Catalog Visibility
*Objective: Ensure verified sellers/stores/products follow strict visibility rules across all 3 seller portals, Admin, and Buyer storefront views.*

- [x] **3.1 Store Rejection Visibility & Store Controls (`bizzyqcu-server` + `bizzyqcu-client`)**
  - Persist `rejectionReason` on `Store` in `VerificationService.reviewStore` (`verification.service.ts:458-468`), and clear it on re-submission/approval. Include `approvalStatus` and `rejectionReason` in `StoreService.getMyStore`.
  - Display `store.approvalStatus` + `store.rejectionReason` banner in Seller `Dashboard.jsx`, `PendingApprovalNotice.jsx`, and `Settings.jsx`, plus `store.isOpen` (Open/Closed toggle) and `bannerUrl` upload in `Settings.jsx`.
  - Allow Admin `VerificationTab.jsx` search to query the backend (`search` param on `GET /admin/verifications`) instead of filtering only the current 12-item page.

- [ ] **3.2 Wire Seller PayMongo Onboarding & Admin Verification (`bizzyqcu-client`)** *(Deferred: PayMongo integration skipped for now)*
  - Add PayMongo Payout Setup card in Seller `Settings.jsx` (shared by Org, Enterprise, Individual) calling `getSellerPaymongoStatus()` and `onboardSellerPaymongo({ accountName, gcashNumber })`.
  - Add PayMongo sub-account status & verify/revoke controls in Admin `VerificationTab.jsx` (`seller` queue cards & inspection modal) calling `reviewSellerPaymongo(sellerProfileId, payload)`.

- [x] **3.3 Standalone Availability Toggle & Edit Re-Verification Warning (`bizzyqcu-client`)**
  - Add a direct Pause/Resume (`isAvailable`) toggle on `ProductList.jsx`, `ProductDetailsModal.jsx`, and `InventoryRow.jsx` calling `setProductAvailability(id, next)` (`PATCH /marketplace/products/:id/availability`, which updates `isAvailable` without resetting `approvalStatus` to `PENDING`).
  - Fix `useProducts.js:365-367, 458-460` so `setProductAvailability` failures surface an error toast and do not mutate local state optimistically on failure.
  - Add an explicit warning banner + confirmation prompt in `EditProduct.jsx` when editing a `VERIFIED` product, and show `"PENDING RE-APPROVAL"` in `ProductCardPreview` (`EditProduct.jsx:710`).
  - Exclude 0-stock items from the *"Active for Sale"* metric (`useProducts.js:172-176`) and show `isAvailable` badge/filter in `InventoryTable.jsx` / `InventoryFilters.jsx`.

- [x] **3.4 Enforce Seller Route & Portal Tier Guards (`bizzyqcu-client`)**
  - Wrap `/seller/*`, `/seller/org/*`, `/seller/enterprise/*`, and `/seller/individual/*` in `src/routes/index.jsx:153-190` with a `<RequireSeller>` guard that checks:
    1. Authenticated `SELLER` role;
    2. Verified user & verified `sellerProfile` (redirecting/rendering `PendingApprovalNotice` on **all** seller sub-pages, not just `Dashboard.jsx`);
    3. Canonical `sellerType` route enforcement so an Organization seller cannot spoof `/seller/enterprise/*` or `/seller/individual/*`.
  - Scope `bizzy_settings_field_cooldowns` in `settings.js:24-43` by `user.id` and replace hardcoded `"Organization Store"` fallback copy in `marketplace/api.js:237-240`.

- [x] **3.5 Fix Buyer Catalog, Stores Directory & Storefront Filtering (`bizzyqcu-server` + `bizzyqcu-client`)**
  - **Server (`catalog.service.ts:51-58`):** Include `id`, `isOpen`, `approvalStatus` in `store.select` of `CatalogService.searchProducts`.
  - **Server (`marketplace.routes.ts`, `store.controller.ts`, `store.service.ts`):** Add paginated `GET /api/v1/marketplace/stores` returning verified stores (including `isOpen`, `pickupLocation`, `sellerProfile.sellerType`, `isPaymongoVerified`, active product count, and min price).
  - **Client (`MarketPage.jsx`, `MB_MarketPage.jsx`, `StoresPage.jsx`, `MB_StoresPage.jsx`, `StorePage.jsx`, `MB_StorePage.jsx`):**
    - Replace `limit: 50` single-shot fetches with server-side pagination on `MarketPage` / `MB_MarketPage`, add category pills to `MB_MarketPage.jsx`, and wire `StoresPage` / `MB_StoresPage` to `GET /marketplace/stores`.
    - Enforce `p.isAvailable !== false && p.approvalStatus === "VERIFIED"` in `StorePage.jsx` and `MB_StorePage.jsx`, gate `<VerifiedSeal />` on `store.approvalStatus === "VERIFIED"`, and add the closed-store banner to `MB_StorePage.jsx`.

---

### Phase 4: Cart Synchronization, Live Inventory & Checkout Pre-Validation
*Objective: Keep cart quantities, prices, and store eligibility continuously synchronized with live backend inventory and prevent invalid items from reaching order creation.*

- [x] **4.1 Server Cart Validation (`bizzyqcu-server/src/modules/cart/cart.service.ts`)**
  - Include `sellerProfile: { select: { isPaymongoVerified: true } }` in `CartService.getOrCreateCart` (`lines 23-31`).
  - In `CartService.updateQuantity` (`lines 146-164`), also assert `product.isAvailable === true`, `product.approvalStatus === "VERIFIED"`, `store.approvalStatus === "VERIFIED"`, and `store.isOpen === true`.
  - In `CartService.getOrCreateCart`, include `priceChanged` metadata if useful and ensure deleted/unavailable products remain clearly flagged.

- [x] **4.2 Client Cart Guards & Sync (`bizzyqcu-client`)**
  - **Files:** `src/lib/CartContext.jsx`, `src/subsystems/orders/pages/Cart/CartPage.jsx`, `src/subsystems/orders/pages/MobileUI/MB_CartPage.jsx`
  - Fix `CartContext.jsx:122-126, 150-153`: when `!target.isAvailable || !target.storeOpen || target.stockQuantity <= 0`, set `maxStock = 0` (never `99`), and enforce `maxStock` even when adding a brand-new item (`!existing`).
  - Disable `+` button in `CartPage.jsx:193-200` and `MB_CartPage.jsx:224-231` when `i.qty >= i.stockQuantity || i.stockQuantity <= 0 || !i.isAvailable || !i.storeOpen`.
  - Show distinct status pills (`"Out of stock"`, `"Store closed"`, `"Currently unavailable"`, `"Only X left"`) and exclude invalid items from selectable checkout totals / disable `"Proceed to checkout"` if any invalid item is selected.
  - Call `refreshCart()` on mount in `CartPage.jsx` and `MB_CartPage.jsx`, persist `checkedMapRef` in `sessionStorage` keyed by `user.id`, and detect price updates between renders to display a dismissible *"Item prices updated"* notice.

- [x] **4.3 Live `"Buy Now"` & Lost-Race Recovery on Checkout (`bizzyqcu-client/src/subsystems/orders/pages/Cart/CheckoutPage.jsx`)**
  - When `isBuyNow === true`, fetch `getPublicProduct(id)` on mount (and subscribe via `useLiveSync` on `"products"`) so `"Buy Now"` reflects live price, `stockQuantity`, `isAvailable`, `store.isOpen`, and `store.sellerProfile.isPaymongoVerified`.
  - Check `fetched.approvalStatus === "VERIFIED"` in `storeMetaById` validation (`CheckoutPage.jsx:189-194`) and handle rejected `getStore` calls safely as unavailable rather than assuming open + PayMongo verified.
  - Highlight per-item stock/store errors directly in the Checkout Order Summary list (`lines 784-824`), and when `POST /orders` fails with HTTP `409` (e.g., last-item race lost), automatically call `refreshCart()` and `emitLiveSync("products")` so the UI updates immediately.

---

### Phase 5: Idempotent Checkout, Resume/Retry Payment & Stale Order Expiry
*Objective: Prevent duplicate orders on retries or abandoned PayMongo checkouts, persist payment links, allow resuming unpaid orders, and automatically expire abandoned `PENDING_PAYMENT` orders.*

- [x] **5.1 Idempotent `POST /orders` & Structured Contact Number (`bizzyqcu-server` + `bizzyqcu-client`)**
  - **Server (`orders.validation.ts`, `orders.service.ts`):**
    - Accept `idempotencyKey` (body or `Idempotency-Key` header) and `buyerContactNumber` (`/^09\d{9}$/` or `+639\d{9}`).
    - Before creating orders in `OrdersService.createOrder`, check for an existing order with `(buyerId, idempotencyKey)` and return `{ orders: existing }` instead of creating duplicates.
    - Store `buyerContactNumber` on `Order` directly instead of overloading `deliveryNotes`.
  - **Client (`CheckoutPage.jsx`, `orders/api.js`):**
    - Generate a UUID `idempotencyKey` per checkout attempt (resetting only when cart items/delivery/payment inputs change) and pass `buyerContactNumber` separately from `notes`.

- [ ] **5.2 Persist Checkout URL, Expose Payment References & Add Resume/Retry Endpoint (`bizzyqcu-server` + `bizzyqcu-client`)** *(Non-PayMongo parts done: exposed `payment` fields & `refundedAmount`, added `checkoutUrl`/`checkoutExpiresAt` schema fields, and fixed `PaymentFailedPage.jsx` to link to `/orders/:id` instead of creating duplicate orders; PayMongo `/orders/:id/pay` retry endpoint deferred)*
  - **Server (`orders.service.ts`, `orders.routes.ts`, `orders.controller.ts`):**
    - Persist `checkoutUrl`, `checkoutExpiresAt` (`now + 30 minutes`), and `Order.expiresAt` when creating PayMongo sessions (`orders.service.ts:525-529`).
    - Include `paymongoCheckoutId`, `paymongoPaymentIntentId`, `checkoutUrl`, `checkoutExpiresAt`, and `refundedAmount` in `getUserOrders`, `getSellerOrders` (or masked reference for sellers), and `getOrderById`.
    - Add `POST /api/v1/orders/:id/pay` (buyer only, when `orderStatus === "PENDING_PAYMENT"` and `payment.status` is `"PENDING"` or `"FAILED"`):
      1. First check PayMongo session status — if already `paid`, settle the order immediately and return `alreadyPaid: true` (prevents duplicate payment!).
      2. If an active unexpired `checkoutUrl` exists, return it.
      3. Otherwise create a fresh PayMongo Checkout Session, update `paymongoCheckoutId`, `checkoutUrl`, `checkoutExpiresAt`, reset `payment.status` to `PENDING`, and return `{ checkoutUrl }`.
  - **Client (`PaymentFailedPage.jsx`, `OrderCard.jsx`, `OrderDetailPage.jsx`):**
    - Update `PaymentFailedPage.jsx` to look up `?order=` and show **"Retry Payment for Order #..."** (calling `POST /orders/:id/pay`) or **"View Order"**—never telling buyers their order wasn't recorded or routing them back to `/checkout` to create a duplicate order.
    - Add a primary **"Pay Now"** button (and expiry countdown) on `OrderCard.jsx` and `OrderDetailPage.jsx` whenever `order.orderStatus === "PENDING_PAYMENT"` and `payment.status !== "PAID"`.

- [x] **5.3 Stale `PENDING_PAYMENT` Auto-Expiry (`bizzyqcu-server`)**
  - Add `OrdersService.expireStalePendingOrders()` (run on a safe interval in `server.ts` + lazily on `getUserOrders` / `getSellerOrders` / `getOrderById` / `createOrder`):
    - Find `PENDING_PAYMENT` orders where `expiresAt < now` and `payment.status === "PENDING"`.
    - Query PayMongo first; if actually `paid`, settle as `PENDING_CONFIRMATION` + `PAID` instead of expiring!
    - Otherwise expire the PayMongo session, transition `orderStatus` → `EXPIRED`, `payment.status` → `EXPIRED`, restore stock via `InventoryService.restoreOrderStock`, insert `OrderStatusHistory`, write `AuditLog`, and emit a `Notification` to the buyer.

---

### Phase 6: Complete Order Status Flow, Cancellations with Reasons & Buyer ↔ Seller Detail Parity
*Objective: Support full e-commerce states (`REJECTED`, `EXPIRED`, `FAILED`), mandatory cancellation/rejection reasons, seller cancellation of paid orders via refund, and 100% consistent Buyer/Seller order details.*

- [x] **6.1 Complete State Machine & Buyer Category Filtering (`bizzyqcu-server` + `bizzyqcu-client`)**
  - **Server (`src/modules/orders/order.state.ts`):**
    - Allow `PENDING_CONFIRMATION` → `["PREPARING", "REJECTED", "CANCELLED"]` (seller can `REJECT` incoming orders with a mandatory reason, distinct from buyer/seller `CANCELLED`).
    - Allow `PENDING_PAYMENT` → `["PENDING_CONFIRMATION", "CANCELLED", "EXPIRED", "FAILED"]`.
    - Keep terminal set: `COMPLETED`, `CANCELLED`, `REJECTED`, `EXPIRED`, `FAILED`.
  - **Client (`src/lib/constants.js`, `src/lib/orderRules.js`, `orderCategories.js`):**
    - Add labels & badge tones for `REJECTED`, `EXPIRED`, `FAILED`, `REFUNDED`, `PARTIALLY_REFUNDED`.
    - Fix `orderCategories.js:4-16`:
      - `"To Pay"`: matches `(rawStatus === "PENDING_PAYMENT" || rawStatus === "FAILED") && paymentStatusRaw !== "PAID"`, OR clarify `"Pending"` tab so **already-paid `PENDING_CONFIRMATION` GCash orders move out of `"To Pay"`** (e.g., into `"To Confirm"` or `"Preparing"` / `"To Ship"`), while unpaid `CASH` orders show a clear `"Cash on Handover"` indicator.
      - `"Cancelled / Expired"`: includes `CANCELLED`, `REJECTED`, `EXPIRED`.

- [x] **6.2 Mandatory Cancellation / Rejection Reasons & Paid-Order Seller Cancellation (`bizzyqcu-server` + `bizzyqcu-client`)** *(Internal full refund record & stock restoration implemented; external PayMongo refund HTTP trigger deferred)*
  - **Server (`orders.validation.ts`, `orders.service.ts`):**
    - Extend `updateOrderStatusSchema` body with `reason: z.string().trim().min(5).max(300).optional()`; require `reason` whenever `status` is `"CANCELLED"` or `"REJECTED"`.
    - On `CANCELLED` / `REJECTED` for an **already-`PAID` GCash order** (allowed for Seller in `PENDING_CONFIRMATION` / `PREPARING`, and Admin): trigger PayMongo refund inside/alongside the cancellation transaction (or create a `PROCESSED` full `RefundRequest`), set `payment.status = "REFUNDED"`, `refundedAmount = payment.amount`, restore stock, record `cancellationReason`, `cancelledByRole`, `cancelledById`, `cancelledAt`, write `OrderStatusHistory` + `AuditLog`, and notify the buyer.
    - For `PENDING_PAYMENT` buyer cancellations: verify via `PayMongoService.expireCheckoutSession` (already implemented at `orders.service.ts:710`) so a paid session cannot be cancelled as unpaid; surface a clear `409` instructing refresh if payment just succeeded.
    - Record stage timestamps (`confirmedAt`/`preparingAt`, `readyAt`, `outForDeliveryAt`, `completedAt`, `cancelledAt`) and append an `OrderStatusHistory` row on every transition.
  - **Client (`OrderDetailPage.jsx`, `OrderCard.jsx`, Seller `Orders.jsx`, `useSellerOrders.js`):**
    - Replace bare `ConfirmDialog` on Buyer Cancel and Seller Cancel/Reject with a **Reason Modal** (preset e-commerce reasons like *"Out of stock"*, *"Store closed early"*, *"Changed mind"*, *"Wrong delivery details"* + required custom note when *"Other"* is selected).
    - Add a `"Decline / Reject"` button alongside `"Confirm & Start Preparing"` for Seller `PENDING_CONFIRMATION` orders, and enable Seller Cancel on `PAID` orders in `PENDING_CONFIRMATION` / `PREPARING` with an explicit *"This will automatically refund the buyer's GCash payment"* warning.
    - Display cancellation/rejection banner (`Cancelled by Buyer/Seller` + `cancellationReason` + timestamp) on both Buyer `OrderDetailPage.jsx` and Seller `Orders.jsx` slide-over.

- [x] **6.3 Buyer ↔ Seller Order Detail Parity (`bizzyqcu-client`)**
  - **Buyer `OrderDetailPage.jsx`:**
    - Fix line `353` to render line subtotal `₱{(price * i.quantity).toFixed(2)}` and sub-label `₱{price.toFixed(2)} each` when `quantity > 1`.
    - Display `order.paymentMethod` (`GCash (PayMongo)` vs `Cash on Delivery / Pickup`), `payment.paidAt`, and PayMongo/Payment reference ID alongside `payment.status`.
    - Display full creation date + time (`toLocaleString`), `buyerContactNumber`, `pickupInstructions`, and `deliveryNotes`.
    - Render `OrderStatusHistory` timestamps on the progress timeline.
  - **Buyer `OrderCard.jsx`:** Display `createdAt`, item summary count/first item, `paymentMethod` + `paymentStatusLabel` pill.
  - **Seller `useSellerOrders.js` & `Orders.jsx`:**
    - Expose `payment.id`, `paymongoCheckoutId`, `paymongoPaymentIntentId`, `paidAt`, `buyerContactNumber`, `cancellationReason`, and `statusHistory` in the slide-over panel.
    - Remove the fragile optimistic `paymentStatus: "Paid"` override at `useSellerOrders.js:233-240` (since `OrdersService.updateStatus` at `orders.service.ts:731-735` already updates `CASH` `payment.status` to `"PAID"` and sets `paidAt` on `COMPLETED`).

---

### Phase 7: Full & Partial Refunds Workflow (Buyer ↔ Seller ↔ Admin)
*Objective: Replace free-text complaint tickets for refunds with a complete, auditable full/partial refund workflow with seller review, admin resolution, PayMongo refund execution, and financial reconciliation.*

- [x] **7.1 Backend Refund Service & Endpoints (`bizzyqcu-server/src/modules/refunds/`)** *(Full/partial refund request lifecycle, seller decision, admin resolution, `refundedAmount` reconciliation, optional stock restoration, audit & notifications complete; external PayMongo `/v1/refunds` HTTP call deferred)*
- [x] **7.2 Frontend Refund UI (`bizzyqcu-client`)** *(Buyer `RefundRequestModal`, `canRequestRefund` guard, `"Return/Refund"` tab, Seller `SellerRefundsTab`, Admin `AdminRefundsTab`, and `ContactAdmin.jsx` file upload complete; PayMongo trigger deferred)*

---

### Phase 8: Order History Enhancements, Printable Receipts & Persistent Notifications
*Objective: Improve order search/filtering, provide official printable/downloadable campus receipts, and replace ephemeral `localStorage` notifications with real cross-device server notifications.*

- [x] **8.1 Order History Search, Sorting & Filters (`bizzyqcu-client`)** *(Item-name search on desktop & mobile `MB_OrdersPage.jsx`, error/retry state on mobile, dynamic `GET /marketplace/categories` in Seller `FilterModal.jsx`, and multi-item category matching in `useSellerOrders.js`)*
- [x] **8.2 Official Campus Receipt & Packing Slip (`bizzyqcu-client`)**
  - Created reusable `OrderReceiptModal.jsx` and `@media print` CSS in `src/index.css` wired to `PaymentConfirmedPage.jsx`, `OrderDetailPage.jsx`, and Seller `Orders.jsx`.
- [x] **8.3 Server-Backed Cross-Device Notifications (`bizzyqcu-server` + `bizzyqcu-client`)**
  - Added `/api/v1/notifications` (`GET`, `PATCH /:id/read`, `PATCH /read-all`) + persistent notifications across orders, status changes, cancellations, expiry, refunds, and `OrderMessage` events; wired `NotificationsPage.jsx`, `OrdersLayout.jsx`, and `SellerTopBar.jsx`.

---

### Phase 9: Accurate Financial Analytics, CSV Exports & Transaction/Audit Timelines
*Objective: Eliminate fabricated analytics numbers, stale CSV exports, and missing order/transaction audit logs.*

- [x] **9.1 Refund-Accurate Revenue & Removal of Fabricated Metrics (`bizzyqcu-server` + `bizzyqcu-client`)**
  - **Server (`dashboard.service.ts`, `analytics.service.ts`):** Deducted `refundedAmount`, excluded `REFUNDED` orders, replaced fabricated `orderCount * 13` / `46/34/20%` visitor numbers and hardcoded `marginPct: 40.0` / `0.95` multipliers with verified metrics (`null` when unmeasured).
  - **Client (`ExportCsvModal.jsx`, `useAnalytics.js`, `exportDatasets.js`, `AnalyticsTab.jsx`, `pageAnalytics.js`, `admin/api.js`):** Synced `ExportCsvModal` range changes with `getSellerAnalytics`, removed `marginPct ?? 40` and 323 synthetic `localStorage` baseline events, and passed `{ from, to, groupBy }` in `AnalyticsTab.jsx`.

- [x] **9.2 Comprehensive `ORDERS` Audit Logs & Timeline Timestamps (`bizzyqcu-server` + `bizzyqcu-client`)**
  - Added `ORDERS` `AuditLog` entries for order creation, status updates, cancellations, rejections, expiry, and refunds; rendered `statusHistory` timelines and added `createdAt` / `paidAt` + full-year timestamps in `AuditLogTab.jsx`.

---

### Phase 10: Automated QA & Edge-Case Verification Suite (`bizzyqcu-server` + `bizzyqcu-client`)
*Objective: Lock in all transaction invariants with repeatable automated tests covering every simulated failure mode.*

- [x] **10.1 Server Unit & Invariant Tests (`bizzyqcu-server/src/tests/transaction-invariants.test.ts`)** *(State machine transitions `REJECTED`/`EXPIRED`/`FAILED`, delivery method rules, role permissions, and refund balance calculations verified via `tsx --test`; DB-backed concurrency tests run manually against Neon)*
- [x] **10.2 Client Unit & Integration Tests (`bizzyqcu-client/tests/`)** *(Updated `orderIntegrationRules.test.js`, added `cartAndCatalogGuards.test.js` and `pageAnalyticsAndRefundRules.test.js`; verified `npm test`, `vite build`, and `tsc`)*
