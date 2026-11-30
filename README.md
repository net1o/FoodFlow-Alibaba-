<div align="center">
  <img src="./public/social-preview.jpg" alt="Ali Baba Samosa Chat — Islamabad Ordering & Operations Platform" width="100%" />

  <h1>Ali Baba Samosa Chat — Ordering, KDS &amp; Workforce Platform</h1>

  <p>
    Production-ready full-stack restaurant ordering, Pakistani wallet checkout (<strong>EasyPaisa</strong>, <strong>JazzCash</strong> &amp; <strong>COD</strong>), Live Kitchen Display System (<strong>KDS</strong>), Rider Dispatch <strong>PWA</strong>, Non-Coder Owner Presentation, and 21-module Operations HQ tailored for <strong>Farash Town, Islamabad, Pakistan (PKR)</strong>.
  </p>

  <p>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-orange.svg" alt="License: MIT" /></a>
    <img src="https://img.shields.io/badge/Currency-PKR%20(Rs.)-16a34a.svg" alt="Currency: PKR" />
    <img src="https://img.shields.io/badge/Location-Islamabad%2C%20Pakistan-0f172a.svg" alt="Islamabad, Pakistan" />
    <img src="https://img.shields.io/badge/Deploy-Vercel%20Ready-black.svg" alt="Vercel Ready" />
  </p>
</div>

---

## Key Portals (Unified Responsive Web + PWA)

1. **Customer Storefront (`/`) &amp; Owner Presentation (`?view=presentation`)**
   - Browse Farash Town samosas, chaat, creamy dry-fruit chaat, Sindhi chicken biryani, desi ghee jalebi &amp; khoya badam shakes in **Rs. (PKR)** without signing in.
   - Choose **Home Delivery** (with 12 km Islamabad / Farash Town / Chak Shahzad coverage verification) or **Self Pickup**.
   - Pay via **Cash on Delivery (COD)**, **EasyPaisa (`0323-5967989`)**, or **JazzCash (`0302-5995845`)** with promo codes (`SAMOSA15`, `ALIBABA100`), live order tracking, and interactive **10-Slide Non-Coder Owner Presentation**.
2. **Branch Operations Console (`Ops → Branch Ops`)**
   - Verify EasyPaisa/JazzCash Transaction IDs (TID), accept/reject orders with audit reasons, auto-dispatch riders, manage ingredient stock, and close the daily COD cash drawer.
3. **Kitchen Display System (`Ops → Kitchen KDS`)**
   - High-contrast live prep board with countdown timers, overdue alerts, item-level completion checkboxes, and delay reporting.
4. **Worker Mobile PWA (`Ops → Worker PWA`)**
   - Installable directly on riders' and chefs' phones (zero Play Store needed): live assigned deliveries, Google Maps navigation, COD cash-held ledger, clock-in/out shifts, and isolated personal earnings/settlements.
5. **Super Admin HQ (`Ops → Super Admin HQ`)**
   - 21 executive modules covering revenue KPIs, menu/pricing, roles & permissions, rider fleet, inventory, expenses, refunds, PKR CSV exports, audit logs, and **EasyPaisa / JazzCash settings**.

---

## Quick Start

```bash
npm install
cp .env.example .env
npm run dev
```
Open **http://localhost:3000** in your browser.

For complete guides, read:
- **[Non-Coder Owner Presentation & Operations Guide](./docs/NON_CODER_PRESENTATION_GUIDE.md)**
- **[Installation & Vercel Deployment Guide](./docs/INSTALLATION_AND_SETUP.md)**
- **[EasyPaisa & JazzCash Payment Setup (Pakistan)](./docs/PAYMENTS_PAKISTAN.md)**
- **[Worker PWA & Kitchen KDS Install Guide](./docs/WORKER_PWA_DEPLOYMENT.md)**
- **[Database Guide (Current Firestore vs. Supabase)](./docs/DATABASE_AND_SUPABASE_GUIDE.md)**
- **[Troubleshooting](./docs/TROUBLESHOOTING.md)**
- **[Architecture](./docs/ARCHITECTURE.md)** & **[Agents Guide](./AGENTS.md)**

---

## Verification & Testing

```bash
npm run lint                       # TypeScript type check
npm run build                      # Production Vite + PWA bundle
npx tsx scripts/verify-platform.ts # Pricing (PKR), Islamabad coverage, state machine & payroll tests
npx eslint firestore.rules         # Security rules verification
```

---

## License

Released under the [MIT License](./LICENSE).
