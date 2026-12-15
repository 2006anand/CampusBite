# CampusBite Development Tracker

**Tagline:** Tap. Order. Eat.

## Phase Progress

- [x] **Phase 0**: Workspace inspection & architecture design
- [x] **Phase 1**: Next.js 16 initialization, Tailwind v4 design system, public pages (`/`, `/menu`, `/menu/[id]`, `/about`), and studio food photography
- [x] **Phase 2**: MySQL 8 + Prisma schema (`20261215082839_init`), seed script (`prisma/seed.ts`), `bcryptjs` + HTTP-only JWT + Google OAuth + RBAC (`proxy.ts`)
- [x] **Phase 3**: Dynamic menu search/filtering APIs, persistent DB cart & CartDrawer, server-validated checkout (`/checkout`)
- [x] **Phase 4**: Student dashboard (`/student/dashboard`), visual 7-state order tracker, printable/downloadable receipts, quick reorder, notifications, profile
- [x] **Phase 5**: Kitchen Kanban board (`/kitchen`) with 10s auto-sync & Admin SaaS dashboard (`/admin/dashboard`) with live Recharts analytics, menu/category CRUD, image uploads, order management, student list, payments ledger, and settings
- [x] **Phase 6**: Razorpay backend order creation, HMAC-SHA256 verification (`/api/payments/verify`), and idempotent webhooks (`/api/webhooks/razorpay`)
- [x] **Phase 7**: Automated Vitest unit & MySQL integration tests + Playwright E2E suite
- [x] **Phase 8**: Production build, TypeScript check, ESLint, live server verification, `README.md`, and `.env.example`

## Configuration Notes (Third-Party Credentials)
- **MySQL 8**: Configured with local Docker Compose (`docker-compose.yml`, `mysql:8` on port `3306`, `npm run db:start`) for local verification; swap `DATABASE_URL` for Railway MySQL, PlanetScale, or Aiven in production.
- **Razorpay**: Test credentials (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`) are unset in `.env` — the backend returns a clear `503 RAZORPAY_NOT_CONFIGURED` setup prompt and Cash on Pickup works end-to-end.
- **Google OAuth & Cloudinary**: Optional env vars ready; upload endpoint falls back to validated local storage in `/public/uploads/`.
