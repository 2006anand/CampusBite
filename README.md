# CampusBite — Tap. Order. Eat.

A production-ready college canteen food ordering, kitchen display, payment processing, and SaaS analytics platform built with **Next.js App Router**, **TypeScript**, **MySQL 8**, **Prisma ORM**, **Razorpay**, **Tailwind CSS**, and **Recharts**.

---

## Key Features

### Public Website
- **Home (`/`)**: Hero showcase, live canteen open/closed status & announcement banner, food categories, popular dishes, How It Works, Why Choose CampusBite, FAQ accordion, and responsive footer.
- **Menu (`/menu`)**: Real-time MySQL search, category filtering, Veg/Non-Veg filter, price cap filter, sorting, availability badges, and instant add-to-cart.
- **Food Details (`/menu/[id]`)**: Full dish view with ingredients, allergen warnings, preparation time, quantity selector, and add-to-cart.
- **About (`/about`)**: Platform mission, canteen & student benefits.

### Role-Based Portals
- **Student Dashboard (`/student/dashboard`) & Checkout (`/checkout`)**:
  - Persistent MySQL-backed cart synced across sessions.
  - Pickup time slot selection, special kitchen instructions, server-calculated tax & service fee.
  - Visual 7-state order progress tracker (`Pending`, `Confirmed`, `Preparing`, `Ready for Pickup`, `Completed`, `Cancelled`, `Rejected`).
  - Printable & downloadable order receipts, quick reorder, notifications, and profile management.
- **Kitchen Display (`/kitchen`)**:
  - Real-time 4-column Kanban board (`New Orders`, `Preparing`, `Ready for Pickup`, `Completed`) with 10-second auto-sync and server-authorized status transitions.
  - Strictly isolated from admin financial settings.
- **Admin Dashboard (`/admin/dashboard`)**:
  - Live KPIs (Today's Revenue, Total/Pending/Completed Orders, Active Dishes, Average Order Value).
  - Interactive Recharts analytics (Revenue Trend, Orders Volume, Top Selling Dishes, Order Status & Payment Distributions) with date-range filtering.
  - Orders table with search, status/date filters, order detail modal, accept/reject with reason.
  - Full Menu & Category CRUD with Cloudinary / validated local image upload and delete confirmation dialogs.
  - Student account management, Payment ledger, and Canteen Settings (hours, tax %, service fee, cash toggle, pickup slots, announcements).

### Security & Payments
- `bcryptjs` password hashing (12 rounds), HTTP-only `SameSite=Lax` signed JWT sessions (`jose`), optional Google OAuth 2.0.
- Next.js 16 `proxy.ts` + server-side `requireAuth()` / `requireRole()` guards on every API route and protected page.
- Sliding-window rate limiting on auth & order/payment endpoints.
- **Razorpay Integration**: Server-authoritative order amounts from DB, HMAC-SHA256 signature verification (`/api/payments/verify`), idempotent webhook processing (`/api/webhooks/razorpay`).

---

## Local Development Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Update `DATABASE_URL` and `AUTH_SECRET` (generate with `openssl rand -base64 32`).

### 3. Start MySQL 8
Use your local/cloud MySQL 8 database (PlanetScale, Aiven, Railway MySQL, or the included local Docker Compose service via `docker-compose.yml`):
```bash
npm run db:start
```

### 4. Run Migrations & Seed Data
```bash
npx prisma migrate dev
npm run db:seed
```

Seeded accounts:
- **Admin**: `admin@campusbite.edu` / `Admin@123`
- **Kitchen**: `kitchen@campusbite.edu` / `Kitchen@123`
- **Student**: `aarav@campusbite.edu` / `Student@123`

### 5. Run Development or Production Server
```bash
npm run dev
# or production:
npm run build && npm run start
```

---

## Razorpay & Optional Integrations

- **Razorpay Test Mode & UPI Payments**: Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `NEXT_PUBLIC_RAZORPAY_KEY_ID` in `.env`. Without these keys, online Razorpay checkout displays a setup prompt instead of simulating fake payments, while Cash on Pickup (when enabled in Admin Settings) works out of the box. See the complete [UPI Payment Architecture & Operations Guide](docs/UPI_PAYMENT_GUIDE.md) for UPI Intent, Dynamic QR, webhook testing, refunds, and live deployment steps.
- **Google OAuth**: Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (authorized redirect URI: `<APP_URL>/api/auth/google/callback`).
- **Cloudinary**: Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Falls back to validated local uploads in `/public/uploads`.

---

## Automated Testing

```bash
# Type check & Lint
npx tsc --noEmit && npm run lint

# Unit & MySQL Integration Tests (Vitest)
npm test

# End-to-End Tests (Playwright - starts production server on port 3010 after build)
npm run test:e2e
```

---

## Deployment (Railway or Vercel + Managed MySQL)

### Option A: Deploy to Railway (Recommended All-in-One)
`railway.json` + `Dockerfile` + `scripts/railway-start.mjs` are pre-configured for Docker builds (`npm run build`), automatic Prisma migrations (`prisma migrate deploy`), automatic one-time initial seeding on empty databases, and `/api/health` healthchecks.

1. Create a new project at https://railway.app/new → **Deploy from GitHub repo** → select `2006anand/CampusBite`.
2. Click **+ New → Database → Add MySQL** in the same Railway project.
3. In your Next.js service **Variables**, add:
   - `DATABASE_URL` → `${{MySQL.DATABASE_URL}}` (Railway variable reference)
   - `AUTH_SECRET` → 32+ random characters (`openssl rand -base64 32`)
   - `NEXT_PUBLIC_APP_URL` → `https://<your-service>.up.railway.app`
   - Optional integrations: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
4. On first deploy, `npm run start:railway` automatically runs `prisma migrate deploy` and seeds the initial menu, canteen settings, and demo accounts if the database is empty. (To manually re-run seed later: `railway run npm run db:seed`).
5. Verify `GET https://<your-service>.up.railway.app/api/health` returns `{"status":"ok","database":"connected",...}`.
6. Set your Razorpay Webhook URL to `https://<your-service>.up.railway.app/api/payments/webhook`.

### Option B: Deploy to Vercel + PlanetScale / Aiven MySQL

1. Provision a MySQL 8 database on **PlanetScale**, **Aiven**, or **Railway MySQL** and copy the TLS connection string into `DATABASE_URL` (e.g., append `?sslaccept=strict` for PlanetScale or your provider's required SSL parameters).
2. Push this repository to GitHub (or deploy via Vercel CLI) and import it into **Vercel**.
3. Add all required environment variables from `.env.example` in **Vercel → Settings → Environment Variables** (`DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, plus optional Razorpay, Google OAuth, and Cloudinary keys — note Cloudinary is required for admin image uploads on Vercel's read-only serverless filesystem).
4. Run migrations & seed against your production database:
   ```bash
   DATABASE_URL="your-prod-mysql-url" npx prisma migrate deploy
   DATABASE_URL="your-prod-mysql-url" npm run db:seed
   ```
5. Verify your live deployment via `GET https://your-domain.vercel.app/api/health` (confirms MySQL connectivity and integration status).
6. Configure your Razorpay webhook URL to `https://your-domain.vercel.app/api/webhooks/razorpay` for `payment.captured`, `order.paid`, and `payment.failed` events.
