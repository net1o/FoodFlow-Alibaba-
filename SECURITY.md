# Security Policy

## Supported Versions

| Version | Supported |
| --- | --- |
| `main` (v1.1.x — Pakistan PKR & Single Store) | Yes |
| `< 1.1.0` | No — please upgrade |

## Security Architecture Highlights

- **Server-Authoritative Totals & Coverage**: All product pricing, PKR totals, GST, promotional coupon rules, and Haversine coverage distances are recalculated on the backend (`/api/orders/quote` and `/api/payments/verify`). Client totals are never trusted.
- **Role-Based Access Control (RBAC)**: Strict Firestore security rules (`firestore.rules`) isolate customer private records, worker earnings/advances/settlements, and admin/manager operations.
- **EasyPaisa & JazzCash Verification**: Automated merchant webhook handlers validate HMAC-SHA256 signatures using constant-time `crypto.timingSafeEqual`. Manual TIDs remain in `PENDING_VERIFICATION` until verified by an authorized manager or admin.
- **No Secrets in Client Bundles**: Merchant integrity salts, private keys, and service credentials stay strictly inside server environment variables (`.env` / Vercel Environment Variables).

## Reporting a Vulnerability

If you discover a security vulnerability, **do not open a public GitHub issue**. Instead, email `orders@alibabasamosa.pk` with:

1. A clear description of the vulnerability and affected endpoint or file.
2. Steps to reproduce or a minimal proof-of-concept.
3. Suggested remediation, if available.

We aim to acknowledge reports within 48 hours and publish fixes promptly.
