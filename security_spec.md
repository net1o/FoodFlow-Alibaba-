# FoodFlow Security Specification & Payload-First TDD

## 1. Core Data Invariants

1. **Identity Integrity**: No user may create a document claiming another user's `uid` or `customerId`. On `users/{userId}` creation, non-admins may only set `role: 'customer'` (preventing self-elevation to `super_admin` or `branch_manager`).
2. **PII Isolation**: Email addresses, phone numbers, and saved addresses live in `users/{userId}/private/{docId}`, readable and writable only by the owning `userId` or a verified Super Admin.
3. **Immutable Financial & Audit Ledgers**: `payments`, `refunds`, `workerEarnings`, `workerAdvances`, `cashReconciliations`, `inventoryTransactions`, `auditLogs`, and `orders/{orderId}/statusHistory` forbid client-side `delete` and restrict `update` strictly to system/admin settlement linking where required (`settled`, `settlementId`)—never editing amounts or historical totals.
4. **Branch-Level Isolation**: A Branch Manager or Worker of `branch-downtown` cannot read or mutate orders, cash reconciliations, expenses, or inventory belonging to `branch-uptown`.
5. **Path ID & Payload Bounds**: Every document ID matches `^[a-zA-Z0-9_-]{1,128}$`, and every string/array enforces explicit max bounds to prevent storage/bandwidth exhaustion.
6. **Verified Email Gate**: All authenticated writes require `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with `PERMISSION_DENIED`)

1. **Self-Role Escalation**: Customer writes `/users/{myUid}` with `{ role: 'super_admin' }`.
2. **Shadow Ghost Field**: Customer creates `/orders/{id}` with `{ ..., isRefunded: true, shadowFlag: true }`.
3. **Unverified Email Spoof**: User with `email: 'dazzlingmushk@gmail.com'` and `email_verified: false` attempts admin write.
4. **Cross-User Order Hijack**: Customer A creates order with `customerId: 'customer-B'`.
5. **Cross-User PII Read**: Authenticated Customer A calls `get('/users/customer-B/private/profile')`.
6. **Unbounded List Scrape**: Non-admin user runs `list('/orders')` without `where('customerId', '==', uid)` / branch scope.
7. **Status Shortcutting**: Customer updates `/orders/{id}` directly from `NEW` to `DELIVERED` or `REFUNDED`.
8. **Financial Tampering**: Customer or Worker attempts `update` or `delete` on `/payments/{paymentId}` to alter `amount`.
9. **Salary Self-Credit**: Worker attempts to write `/workerEarnings/{id}` for themselves (`BONUS` $10,000).
10. **Cross-Branch Mutation**: Manager of `branch-1` attempts `update` on `/orders/{orderInBranch2}`.
11. **Path ID Poisoning**: Attacker writes `/orders/invalid..id..2000chars...` exceeding 128 chars or containing slashes/dots.
12. **Terminal State Mutation**: Any non-admin attempts to update an order after `status` reaches `DELIVERED`, `COLLECTED`, or `REFUNDED`.
