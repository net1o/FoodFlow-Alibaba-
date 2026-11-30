# FoodFlow — Multi-Branch Restaurant Ordering & Workforce Operations Platform

## 1. Architecture Document

FoodFlow is structured as a **modular monolith** designed for multi-branch restaurant operations, supporting Web (Responsive Customer Storefront, Super Admin HQ, Branch Manager Console, Kitchen Display System, and Installable Worker/Rider PWA) with clean API boundaries ready for future Android and iOS native clients.

### System Architecture Diagram

```
+-----------------------------------------------------------------------------------+
|                                CLIENT INTERFACES                                  |
|  +------------------+  +------------------+  +---------------+  +---------------+ |
|  | Customer Web App |  | Super Admin HQ   |  | Branch Mgr &  |  | Worker/Rider  | |
|  | (Browse, Cart,   |  | (21 Modules, All |  | KDS Live      |  | Mobile PWA    | |
|  |  Maps, Tracking) |  |  Branches, Audit)|  | Screen        |  | (Offline/GPS) | |
|  +--------+---------+  +--------+---------+  +-------+-------+  +-------+-------+ |
+-----------|---------------------|--------------------|------------------|---------+
            | HTTPS + Bearer ID Token + WebSocket (/ws)
            v
+-----------------------------------------------------------------------------------+
|                        APPLICATION CORE (Express + Vite + React)                  |
|  +-----------------------+  +------------------------+  +-----------------------+ |
|  | Auth & RBAC Guard     |  | Order Lifecycle Engine |  | Smart Dispatch Engine | |
|  | (Firebase ID Token    |  | (Strict State Machine, |  | (Score: Workload,     | |
|  |  + Branch Isolation)  |  |  Server Price Calc)    |  |  Distance, Role)      | |
|  +-----------------------+  +------------------------+  +-----------------------+ |
|  +-----------------------+  +------------------------+  +-----------------------+ |
|  | Financial Ledger      |  | Inventory & Recipe     |  | Realtime Event Bus    | |
|  | (Immutable Payments,  |  | Consumption Engine     |  | (WebSocket Rooms per  | |
|  |  COD & Weekly Payroll)|  | (Auto Deduct/Reversal) |  |  Branch + Order)      | |
|  +-----------------------+  +------------------------+  +-----------------------+ |
+-----------|------------------------------------------|----------------------------+
            |                                          |
            v                                          v
+-------------------------------+          +----------------------------------------+
| Cloud Firestore + Auth        |          | Google Maps Platform                   |
| - Real-time onSnapshot sync   |          | - Places Autocomplete (Session Tokens) |
| - Eight-Pillar Security Rules |          | - Routes API (ETA & Polyline)          |
| - PII Split Collections       |          | - AdvancedMarkerElement + Service Areas|
+-------------------------------+          +----------------------------------------+
```

### Modular Monolith Boundaries (`src/modules/`)

1. **`core-org`**: Organizations, Branches, Service Area Radii/Polygons, Operational Hours, Roles & Permissions.
2. **`catalog`**: Menu Categories, Products, Size Variants, Add-ons, Promotions, Coupons.
3. **`ordering`**: Cart validation, server-side pricing calculation, Order State Machine (`NEW -> BRANCH_ACCEPTED -> KITCHEN_QUEUED -> PREPARING -> READY / READY_FOR_PICKUP -> OUT_FOR_DELIVERY -> DELIVERED / COLLECTED`, plus `REJECTED`, `CANCELLED`, `REFUND_PENDING`, `REFUNDED`).
4. **`operations-kds`**: Branch Order Acceptance/Rejection, KDS live ticket board, item-level completion, prep timers, delay alerts.
5. **`workforce-dispatch`**: Workers, Shifts, Attendance Clock-In/Out, Smart Assignment Scoring Engine (Kitchen & Rider), Accept/Reject/Override flows.
6. **`delivery-maps`**: Google Maps Places Autocomplete, Delivery Coverage Validation, Rider Route & GPS simulation/updates, COD collection.
7. **`finance-payroll`**: Immutable Customer Payments, Idempotent Gateway Webhooks, Refunds, Daily Branch Cash Reconciliation, Worker Earnings (`BASE_WAGE`, `SHIFT_WAGE`, `ORDER_INCENTIVE`, `TIP`, `BONUS`), Advances/Deductions, Weekly Settlement Approval & Payout Receipts, Branch Expenses.
8. **`inventory`**: Ingredients, Suppliers, Recipes (BOM per product), Branch Stock, Purchase Receipts, Transfers, Wastage, Automated Recipe Consumption & Cancellation Reversals.
9. **`governance`**: Audit Logs, Notifications, System Settings.

---

## 2. Database Entity-Relationship Diagram (ERD)

All entities use unique string/UUID identifiers, explicit `orgId` and `branchId` scoping where applicable, integer-cent or fixed-precision numeric monetary values (no floating-point currency drift), and immutable audit/ledger collections.

```
organizations (1) ──< branches (N) ──< branchServiceAreas (N)
      │                    │
      │                    ├──< branchInventory (N) >── ingredients (1)
      │                    ├──< inventoryTransactions (N)
      │                    ├──< workers (N) ──< workerShifts / attendance (N)
      │                    ├──< cashReconciliations (N)
      │                    ├──< branchExpenses (N)
      │                    └──< orders (N)
      │                              ├──< orderStatusHistory (N)
      │                              ├──< orderAssignments (N)
      │                              ├──< deliveries (1)
      │                              ├──< payments (N) ──< refunds (N)
      │                              └──< workerEarnings (N)
      │
      ├──< menuCategories (N) ──< products (N) ──< recipes (1)
      ├──< suppliers (N)
      ├──< promotions / coupons (N)
      ├──< workerAdvances (N) & workerSettlements (N)
      └──< auditLogs (N) & notifications (N)

users/{uid} (public/role meta) ──< users/{uid}/private/profile (PII: email, phone, addresses)
```

---

## 3. Complete Screen Map

### A. Customer Website (`/`)
1. **Homepage**: Editorial hero, branch & delivery/pickup mode selector, featured dishes, category quick-jump, coverage checker.
2. **Menu & Categories**: Live search, category tabs, dietary/prep-time indicators, product cards.
3. **Product Details & Customization Drawer/Modal**: Size variants, multi-select add-ons, special instructions, live server-matched price preview.
4. **Shopping Cart Drawer**: Itemized breakdown, quantity steppers, promo/coupon code application, subtotal/tax/delivery fee preview.
5. **Checkout & Address Management**: Delivery vs. Pickup toggle, Google Maps Places Autocomplete + pin verification, branch coverage check, COD or Digital Payment selection, saved addresses.
6. **Live Order Tracking**: Real-time timeline (`NEW` -> `DELIVERED`/`COLLECTED`), Google Map showing branch, rider pin, route polyline & ETA.
7. **Order History & Reorder**: Past orders list with 1-click Reorder into cart and digital receipt view.
8. **Customer Profile & Auth**: Google Sign-In, saved delivery addresses, preferences.
9. **Support, Terms & Privacy**: Help center, branch contact info, Google Maps & FoodFlow Terms/Privacy policies.

### B. Super Admin HQ Dashboard (`/ops/admin`) — All 21 Modules
1. **Overview & Analytics**: Chain-wide GMV, order volume, branch comparison, active riders, low-stock alerts.
2. **Branch Management**: Create/edit branches, coordinates, delivery radius, fees, operating status.
3. **Menu & Product Management**: Full catalog CRUD, branch availability, prep times.
4. **Categories & Product Variants**: Category ordering, size variants & add-on groups.
5. **Pricing & Promotions**: Coupons, discount rules, minimum order thresholds, tax rates.
6. **Order Management**: Cross-branch live order monitor with intervention controls.
7. **Customer Management**: Customer directory, order counts, lifetime value.
8. **Worker Management**: Staff directory across all branches & roles.
9. **Roles & Permissions**: Role-to-capability permission matrix.
10. **Attendance & Shifts**: Shift scheduler and clock-in/out attendance ledger.
11. **Rider Management**: Fleet status, live map overview, active deliveries, COD balances.
12. **Inventory Management**: Chain-wide ingredient stock, transfers, wastage, low-stock alerts.
13. **Supplier Management**: Vendor directory, lead times, purchase order receiving.
14. **Financial Management**: Immutable payment ledger, digital vs. COD breakdown, revenue by branch.
15. **Worker Earnings & Settlements**: Earnings ledger, advances, weekly settlement calculation, approval & payout recording.
16. **Expenses**: Operating expenses across branches.
17. **Refunds**: Refund approval queue and immutable reversal records.
18. **Reports**: Daily/weekly financial & operational exportable reports (CSV).
19. **Notifications**: Chain-wide operational alerts & broadcast notifications.
20. **Audit Logs**: Immutable chronological log of every sensitive mutation.
21. **System Settings**: Organization defaults, tax/delivery configuration, PWA & notification preferences.

### C. Branch Management Dashboard (`/ops/branch`) — Branch-Isolated
1. Branch KPI Overview (today's revenue, active orders, kitchen load, rider availability).
2. Incoming Order Queue (Accept / Reject with mandatory reason).
3. Kitchen Queue & Smart Dispatch Override (manual/auto kitchen & rider assignment).
4. Staff & Rider Availability Monitor.
5. Branch Stock & Inventory (receive stock, log wastage, low-stock alerts).
6. Daily Cash Reconciliation & Closing (rider COD reconciliation, cash count, variance, closing balance).
7. Branch Expenses & Performance Summary.

### D. Kitchen Display System (`/ops/kds`) — Live Screen
1. High-contrast full-viewport ticket board grouped by `KITCHEN_QUEUED`, `PREPARING`, `READY` / `READY_FOR_PICKUP`.
2. Live preparation countdown timers with overdue / delayed alert highlighting.
3. Item-level completion checkboxes and priority tags.
4. One-tap state progression + delay reporting.

### E. Worker & Rider Mobile PWA (`/ops/worker`)
1. Mobile-first thumb-zone navigation (My Tasks, Schedule/Attendance, Earnings, Wallet/COD).
2. **Kitchen / Waiter**: Assigned tickets, item instructions, prep timer, mark ready / delay report, tips & performance.
3. **Delivery Rider**: Assigned deliveries, Google Maps route launch/embed, pickup & delivery confirmation, COD cash collected & deposit submission, daily delivery history.
4. **Personal Earnings & Attendance**: Clock in/out, shift history, personal earnings & weekly settlement receipts (isolated strictly to own `workerId`).

---

## 4. API Specification (`server.ts`)

All mutating and privileged endpoints verify `Authorization: Bearer <Firebase_ID_Token>` via `firebase-admin` (`verifyIdToken`) and enforce server-side role/branch checks and input validation.

| Method & Path | Auth / Role | Purpose |
|---|---|---|
| `GET /api/health` | Public | Health check |
| `POST /api/orders/quote` | Public / Customer | Authoritative server-side price, tax, delivery fee & coupon calculation |
| `POST /api/orders/validate-transition` | Staff / Customer | Validates strict order state transitions & records immutable history |
| `POST /api/payments/verify` | Authenticated | Verifies digital payment with idempotency key (rejects duplicate callbacks) |
| `POST /api/payments/refund` | Super Admin / Branch Mgr | Issues immutable refund & triggers inventory reversal if cancelled |
| `POST /api/dispatch/recommend` | Branch Mgr / Super Admin | Smart Worker Assignment scoring (workload, distance, prep time, fairness) |
| `POST /api/finance/daily-closing` | Branch Mgr / Super Admin | Computes & verifies daily cash reconciliation & COD balance |
| `POST /api/finance/settlements/generate` | Super Admin | Calculates weekly worker settlements (gross earnings minus advances) |
| `WS /ws` | Room Subscription | Real-time broadcast (`order:created`, `order:updated`, `kds:tick`, `rider:location`) |

---

## 5. Development Milestone Plan

- **Phase 1 — Foundation**: Firebase Auth & Firestore provisioning, `firebase-blueprint.json`, hardened Eight-Pillar `firestore.rules`, Express + WebSocket server, PWA manifest & service worker, food photography & design system.
- **Phase 2 — Customer Ordering**: Multi-branch storefront, Google Maps Places Autocomplete & coverage check, product customization, cart drawer, server-priced checkout, live order tracking & reorder.
- **Phase 3 — Operations & KDS**: Branch Dashboard (accept/reject, overrides), live KDS ticket board with item checklists & prep timers, Smart Worker Assignment Engine.
- **Phase 4 — Delivery & Worker PWA**: Mobile-ergonomic Worker & Rider PWA (offline banner, install prompt, clock-in/out, COD collection & deposit, Google Maps delivery routing).
- **Phase 5 — Finance, Inventory & Super Admin HQ**: All 21 Super Admin modules, immutable financial ledgers, daily branch cash closing, weekly worker settlement payouts, recipe-based inventory deductions & reversals.
- **Phase 6 — Verification & Hardening**: Security rule ESLint verification, Red Team audit, end-to-end verification of all 16 test scenarios, TypeScript & production build validation.

---

## 6. Security & Financial Integrity Plan

1. **Zero Client Trust on Pricing**: Cart totals, variant prices, add-ons, delivery fees, coupon discounts, and taxes are always recalculated from authoritative catalog & branch records before order finalization.
2. **Idempotent Payment & Webhook Guard**: Every digital payment transaction requires a unique `idempotencyKey`; duplicate payment confirmations are safely rejected without double-crediting.
3. **Immutable Financial Ledgers**: `payments`, `refunds`, `workerEarnings`, `workerAdvances`, `cashReconciliations`, and `inventoryTransactions` are append-only. Corrections use explicit reversal/adjustment entries.
4. **Separation of Cash Custody & Payroll**: Customer COD collected by a rider is tracked in `deliveries.codCollected` and `cashReconciliations`, never credited as worker salary and never auto-deducted from wages on unexplained variance.
5. **Eight-Pillar Firestore Security Rules + Server RBAC**: Branch-level isolation ensures a Branch Manager only sees/mutates their `branchId`, workers only see their own private earnings/advances, PII is split into `users/{uid}/private/profile`, and Super Admin retains cross-branch oversight.
