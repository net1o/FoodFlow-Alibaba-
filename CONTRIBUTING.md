# Contributing to Alibaba Samosa Center Ordering & Operations Platform

Thank you for contributing to the **Alibaba Samosa Center** web ordering, Kitchen Display System (KDS), Worker PWA, and Operations Console!

## Development Workflow

1. **Fork & Branch**: Create a feature or bugfix branch from `main` (e.g., `feat/easypaisa-webhook-tests` or `fix/mobile-cart-spacing`).
2. **Read Repository Rules**: Review [`AGENTS.md`](./AGENTS.md) before modifying database schemas, security rules, or server routes.
3. **Install & Run Locally**:
   ```bash
   npm install
   cp .env.example .env
   npm run dev
   ```
4. **Verify Before Submitting**:
   ```bash
   npm run lint
   npm run build
   npx tsx scripts/verify-platform.ts
   npx eslint firestore.rules
   ```
5. **Log Significant Changes**: Add an entry to [`docs/MODIFICATION_LOG.md`](./docs/MODIFICATION_LOG.md) and [`CHANGELOG.md`](./CHANGELOG.md).

## Commit & Pull Request Guidelines

- Keep PRs focused on a single feature, bugfix, or documentation improvement.
- Never commit `.env`, API keys, service-account JSON credentials, or customer phone/address dumps.
- Ensure all UI currency amounts use `formatPKR()` from `src/modules/core/businessLogic.ts`.
- Ensure mobile (`375px`) and desktop (`1280px+`) layouts have zero horizontal overflow.

## Reporting Bugs

Please open an issue using the [Bug Report Template](./.github/ISSUE_TEMPLATE/bug_report.md) with reproduction steps, browser/device info, and console errors.
