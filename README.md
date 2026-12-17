# CampusBite — Tap. Order. Eat.

# Canteen Automation System

# Live Deploy -https://campusbiteproduction-c32a18d8.up.railway.app/

A full-stack college canteen food ordering, kitchen display system (KDS), dual UPI/Razorpay checkout, and admin SaaS analytics platform built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **MySQL 8**, **Prisma 6**, **Tailwind CSS v4**, and **Recharts**.

---

## Table of Contents

- [Key Capabilities](#key-capabilities)
- [Tech Stack](#tech-stack)
- [System Architecture & Workflow Diagrams](#system-architecture--workflow-diagrams)
  - [1. High-Level System Architecture](#1-high-level-system-architecture)
  - [2. End-to-End Ordering, Custom UPI QR & Razorpay Checkout Flow](#2-end-to-end-ordering-custom-upi-qr--razorpay-checkout-flow)
  - [3. Order Fulfillment State Machine & Role Guards](#3-order-fulfillment-state-machine--role-guards)
  - [4. Authentication & RBAC Session Flow](#4-authentication--rbac-session-flow)
  - [5. Payment Record & Refund State Machine](#5-payment-record--refund-state-machine)
  - [6. Visual ER & Data Flow Diagrams (JPEG, A4 Print & PDF)](#6-visual-er--data-flow-diagrams-jpeg-a4-print--pdf)
- [Role-Based Portals](#role-based-portals)
- [Database Schema (MySQL 8 + Prisma 6)](#database-schema-mysql-8--prisma-6)
- [Project Structure](#project-structure)
- [API Endpoints Reference](#api-endpoints-reference)
- [Local Development Setup](#local-development-setup)
- [Environment Variables](#environment-variables)
- [NPM Scripts & Automated Testing](#npm-scripts--automated-testing)
- [Deployment Guide](#deployment-guide)
- [Related Documentation](#related-documentation)

---

## Key Capabilities

- **Server-Authoritative Checkout Pricing**: Cart totals, tax rates (`taxRatePercent`), and flat service charges (`serviceChargeFlat`) are computed server-side from live MySQL prices inside serializable transactions (`runSerializableTransaction`), storing immutable price snapshots on `OrderItem` rows.
- **Dual Online Payment Mode (Razorpay + Custom UPI QR Bill)**:
  - **When Razorpay credentials are configured**: Creates a 15-minute gateway order (`/api/payments/create-order`), verifies HMAC-SHA256 callbacks (`/api/payments/verify`), and processes idempotent webhooks (`/api/webhooks/razorpay` / `/api/payments/webhook`).
  - **When Razorpay credentials are omitted**: Automatically presents an interactive **Custom UPI QR & Itemized Bill** (`CustomQrBill` featuring `/images/payment-qr.jpg`), printable bill summary, **Switch to Cash on Pickup** fallback (`PATCH /api/orders/[id]/switch-to-cash`), Student Dashboard QR re-open modal, and Admin **Accept / Reject** approval for `PAYMENT_PENDING` orders.
- **Role-Based Access Control (RBAC)**: Edge proxy (`src/proxy.ts`) + server-side `requireAuth()` and `requireRole()` guards enforce strict boundaries across `STUDENT`, `KITCHEN`, and `ADMIN` portals.
- **Kitchen Isolation**: Unpaid `PAYMENT_PENDING` orders are excluded from the `/kitchen` Kanban board until online payment is verified (`CONFIRMED`), accepted by an admin, or switched to Cash (`PENDING`).
- **MySQL 8 Reliability**: Built for InnoDB `Serializable` transactions with automatic retry handling for `P2034` write conflicts and deadlocks (`src/lib/db/prisma.ts`).

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework** | Next.js `16.5.0` (App Router, Turbopack), React `19.3.1`, TypeScript `5` |
| **Styling & UI** | Tailwind CSS `4.3.3`, Framer Motion `15.0.1`, Lucide React `1.88.0`, Recharts `3.11.3` |
| **Forms & Validation** | React Hook Form `7.92.0`, `@hookform/resolvers`, Zod `4.6.7` |
| **Database & ORM** | MySQL 8, Prisma `6.19.3` (`@prisma/client`) |
| **Authentication** | `bcryptjs` (12 rounds), HTTP-only `SameSite=Lax` signed JWT (`jose`), optional Google OAuth 2.0 |
| **Payments** | Razorpay Node SDK `2.9.8` (HMAC-SHA256 verification & webhooks) + Custom UPI QR & Itemized Bill |
| **Media Storage** | Cloudinary `2.11.0` (optional) with validated local upload fallback (`/public/uploads`) |
| **Testing** | Vitest `5.1.2` (unit + MySQL integration), Playwright `1.65.2` (Desktop Chrome E2E) |
| **Deployment** | Docker (`Dockerfile`), Railway (`railway.json`, `scripts/railway-start.mjs`), Vercel (`vercel.json`) |

---

## System Architecture & Workflow Diagrams

### 1. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Clients["Client Portals (Next.js App Router + React 19)"]
        PUB["Public Storefront (/ /menu /menu/id /about)"]
        STU["Student Portal (/student/dashboard /checkout)"]
        KIT["Kitchen Display (/kitchen)"]
        ADM["Admin SaaS Dashboard (/admin/dashboard)"]
    end

    subgraph Edge["Proxy & API Boundary"]
        PROXY["src/proxy.ts (JWT Verification & Role Redirects)"]
        API["Route Handlers (src/app/api/*)"]
        GUARD["Auth Helpers, Zod Schemas & Sliding Rate Limiter"]
    end

    subgraph Core["Business Logic & Payment Layer"]
        SVC["Domain Services (food, cart, order, payment, analytics, settings)"]
        TX["runSerializableTransaction (P2034 & InnoDB Deadlock Retry)"]
        GW["Payment Gateway Abstraction & State Machine"]
        QR["CustomQrBill Component (/images/payment-qr.jpg)"]
    end

    subgraph Storage["Data & External Integrations"]
        MYSQL[("MySQL 8 Database (Prisma 6 ORM)")]
        RZP["Razorpay Checkout & Webhooks"]
        OAUTH["Google OAuth 2.0"]
        CLOUD["Cloudinary / Local /public/uploads"]
    end

    Clients --> PROXY
    PROXY --> API
    STU --> QR
    API --> GUARD --> SVC
    SVC --> TX --> MYSQL
    SVC --> GW --> RZP
    API --> OAUTH
    API --> CLOUD
```

---

### 2. End-to-End Ordering, Custom UPI QR & Razorpay Checkout Flow

```mermaid
flowchart TD
    A["Student adds available items to Cart (/api/cart/items)"] --> B["Proceed to /checkout & submit pickup slot + payment method"]
    B --> C["POST /api/orders (Serializable DB Transaction)"]
    C --> D["Validate canteen open state, item availability, live DB prices, tax & service fee"]
    D --> E["Create Order + OrderItem price snapshot, clear Cart, write AuditLog & Notification"]

    E --> F{"Payment Method?"}

    F -->|"CASH (allowCashPayment = true)"| G["orderStatus = PENDING, paymentStatus = PENDING"]
    G --> H["Visible in Kitchen (/kitchen) & Admin (/admin/dashboard)"]

    F -->|"RAZORPAY (Pay Online)"| I["orderStatus = PAYMENT_PENDING (Hidden from Kitchen)"]
    I --> J{"Razorpay Keys Configured?"}

    J -->|"Yes"| K["POST /api/payments/create-order (15m Expiry)"]
    K --> L["Razorpay Standard Checkout (UPI / Card / NetBanking)"]
    L -->|"Browser Callback"| M["POST /api/payments/verify (Timing-safe HMAC-SHA256)"]
    L -->|"Server Webhook"| N["POST /api/webhooks/razorpay (Idempotent Event Ledger)"]
    M --> O["Payment = PAID, Order = CONFIRMED"]
    N --> O
    O --> H

    J -->|"No (Custom QR Fallback)"| P["Render CustomQrBill (Itemized Bill + /images/payment-qr.jpg)"]
    P --> Q["Student scans QR & pays or prints bill (Re-openable in /student/dashboard)"]
    P -->|"Optional fallback"| R["Switch to Cash on Pickup (PATCH /api/orders/id/switch-to-cash)"]
    R --> G
    Q -->|"Admin verifies payment"| S["Admin clicks Accept in /admin/dashboard (PAYMENT_PENDING -> CONFIRMED)"]
    S --> H
```

---

### 3. Order Fulfillment State Machine & Role Guards

All transitions below are enforced server-side in `src/lib/utils/order-status.ts`:

```mermaid
stateDiagram-v2
    [*] --> PAYMENT_PENDING : Online or Custom QR order created
    [*] --> PENDING : Cash on Pickup order created

    PAYMENT_PENDING --> CONFIRMED : Razorpay verified or Admin Accept
    PAYMENT_PENDING --> PENDING : Switch to Cash on Pickup
    PAYMENT_PENDING --> CANCELLED : Cancelled by Student or Admin
    PAYMENT_PENDING --> REJECTED : Rejected by Admin

    PENDING --> CONFIRMED : Confirmed by Kitchen or Admin
    PENDING --> PREPARING : Started by Kitchen or Admin
    PENDING --> CANCELLED : Cancelled by Student or Admin
    PENDING --> REJECTED : Rejected by Admin

    CONFIRMED --> PREPARING : Started by Kitchen or Admin
    CONFIRMED --> READY_FOR_PICKUP : Marked ready by Kitchen or Admin
    CONFIRMED --> CANCELLED : Cancelled by Admin
    CONFIRMED --> REJECTED : Rejected by Admin

    PREPARING --> READY_FOR_PICKUP : Marked ready by Kitchen or Admin
    PREPARING --> CANCELLED : Cancelled by Admin

    READY_FOR_PICKUP --> COMPLETED : Picked up at counter

    COMPLETED --> [*]
    CANCELLED --> [*]
    REJECTED --> [*]
```

| Role | Permitted Actions |
| --- | --- |
| **Student** | Can only cancel (`CANCELLED`) their own `PAYMENT_PENDING` or `PENDING` orders, or switch them to Cash when enabled. |
| **Kitchen** | Cannot view or transition `PAYMENT_PENDING` orders; advances `PENDING` / `CONFIRMED` / `PREPARING` / `READY_FOR_PICKUP` orders forward to `COMPLETED`. |
| **Admin** | Full transition authority including `PAYMENT_PENDING -> CONFIRMED`, cancellations, rejections with a reason (`rejectionReason`), and refund initiation. |

---

### 4. Authentication & RBAC Session Flow

```mermaid
sequenceDiagram
    actor User
    participant Browser
    participant Proxy as "src/proxy.ts"
    participant API as "Auth API (/api/auth/*)"
    participant DB as "MySQL (User / OAuthAccount)"

    alt Email & Password Login
        User->>Browser: Submit email + password on /login
        Browser->>API: POST /api/auth/login (rate-limited by IP)
        API->>DB: Lookup active user by email
        API->>API: Verify passwordHash (bcryptjs, 12 rounds)
    else Google OAuth 2.0
        User->>Browser: Click Continue with Google
        Browser->>API: GET /api/auth/google -> Google -> /api/auth/google/callback
        API->>DB: Link or upsert OAuthAccount + User
    end

    API-->>Browser: Set HTTP-only SameSite=Lax JWT cookie (jose) + redirectTo
    Browser->>Proxy: Navigate to /student/*, /checkout, /kitchen/*, or /admin/*
    Proxy->>Proxy: verifySessionToken(cookie) & role check
    alt Missing or invalid token
        Proxy-->>Browser: Redirect to /login?redirect=<path>
    else Wrong role for route prefix
        Proxy-->>Browser: Redirect to user's role dashboard
    else Authorized
        Proxy-->>Browser: Allow request -> Server guards verify live DB user
    end
```

---

### 5. Payment Record & Refund State Machine

Enforced server-side in `src/lib/payments/state-machine.ts` for gateway `Payment` records:

```mermaid
stateDiagram-v2
    [*] --> CREATED
    CREATED --> PENDING
    CREATED --> AUTHORIZED
    CREATED --> PAID
    CREATED --> CAPTURED
    CREATED --> FAILED
    CREATED --> CANCELLED
    CREATED --> EXPIRED

    PENDING --> AUTHORIZED
    PENDING --> PAID
    PENDING --> CAPTURED
    PENDING --> FAILED
    PENDING --> CANCELLED
    PENDING --> EXPIRED

    AUTHORIZED --> PAID
    AUTHORIZED --> CAPTURED
    AUTHORIZED --> FAILED
    AUTHORIZED --> CANCELLED
    AUTHORIZED --> EXPIRED

    FAILED --> PENDING : Retry issues fresh gateway order
    CANCELLED --> PENDING : Retry issues fresh gateway order

    PAID --> REFUND_PENDING
    PAID --> PARTIALLY_REFUNDED
    PAID --> REFUNDED

    CAPTURED --> REFUND_PENDING
    CAPTURED --> PARTIALLY_REFUNDED
    CAPTURED --> REFUNDED

    REFUND_PENDING --> PARTIALLY_REFUNDED
    REFUND_PENDING --> REFUNDED
    REFUND_PENDING --> PAID

    PARTIALLY_REFUNDED --> REFUND_PENDING
    PARTIALLY_REFUNDED --> REFUNDED

    EXPIRED --> [*]
    REFUNDED --> [*]
```

---

### 6. Visual ER & Data Flow Diagrams (JPEG, A4 Print & PDF)

All architectural diagrams below are maintained in [`docs/diagrams/`](docs/diagrams/) in **ISO A4 format (`297 × 210 mm`, 300 DPI JPEGs in [`docs/diagrams/a4/`](docs/diagrams/a4/))**, a true-vector **4-page A4 PDF**, original full-resolution JPEGs, and a bundled **ZIP archive**.

#### Direct Downloads (Standard & ISO A4 Page Format)

> **Tip:** To download all A4-ready **JPEG** images in one click as files (instead of opening image previews in browser tabs), use **[Download All A4 JPEGs (.zip)](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/CampusBite-A4-JPEG.zip)**.

| Deliverable | Format | Size | Direct Download | A4 Format (`297×210 mm`) |
| :--- | :--- | :--- | :--- | :--- |
| **A4 JPEGs Bundle** (All 4 ISO A4 JPEGs, `3508×2480`) | `.zip` (`*.jpg`) | ~2.2 MB | [Download A4 JPEGs (.zip)](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/CampusBite-A4-JPEG.zip) | [`docs/diagrams/CampusBite-A4-JPEG.zip`](docs/diagrams/CampusBite-A4-JPEG.zip) |
| **All-in-One Archive** (A4 PDF + A4 JPEGs + Full JPEGs) | `.zip` | ~6.0 MB | [Download Full Archive (.zip)](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/CampusBite-Diagrams.zip) | Included (`a4/` + A4 PDF) |
| **Combined A4 Architecture PDF** (All 4 Diagrams, Vector) | `.pdf` | ~1.4 MB | [Download A4 PDF](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/CampusBite-Architecture-Diagrams-A4.pdf) | [`CampusBite-Architecture-Diagrams-A4.pdf`](docs/diagrams/CampusBite-Architecture-Diagrams-A4.pdf) |
| **Entity-Relationship Diagram** (15 Tables, 7 Enums) | `.jpg` | ~1.4 MB / ~967 KB (A4) | [Full JPEG](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/er-diagram.jpg) | [A4 JPEG (`3508×2480`)](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/a4/er-diagram-a4.jpg) |
| **DFD Level 0** — Context Diagram (`0.0`) | `.jpg` | ~537 KB / ~602 KB (A4) | [Full JPEG](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/dfd-level-0.jpg) | [A4 JPEG (`3508×2480`)](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/a4/dfd-level-0-a4.jpg) |
| **DFD Level 1** — System Overview (`1.0`–`6.0`, `D1`–`D7`) | `.jpg` | ~945 KB / ~608 KB (A4) | [Full JPEG](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/dfd-level-1.jpg) | [A4 JPEG (`3508×2480`)](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/a4/dfd-level-1-a4.jpg) |
| **DFD Level 2** — Checkout, Dual Payment & Kitchen Routing | `.jpg` | ~996 KB / ~613 KB (A4) | [Full JPEG](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/dfd-level-2.jpg) | [A4 JPEG (`3508×2480`)](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/a4/dfd-level-2-a4.jpg) |

#### Entity-Relationship (ER) Diagram — MySQL 8 + Prisma 6

![CampusBite ER Diagram](docs/diagrams/er-diagram.jpg)

Download: [Full-Res JPEG (`er-diagram.jpg`)](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/er-diagram.jpg) · [A4 Print JPEG (`er-diagram-a4.jpg`)](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/a4/er-diagram-a4.jpg) · [A4 Vector PDF](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/CampusBite-Architecture-Diagrams-A4.pdf)

#### DFD Level 0 — System Context & External Entities

![CampusBite DFD Level 0 Context Diagram](docs/diagrams/dfd-level-0.jpg)

Download: [Full-Res JPEG (`dfd-level-0.jpg`)](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/dfd-level-0.jpg) · [A4 Print JPEG (`dfd-level-0-a4.jpg`)](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/a4/dfd-level-0-a4.jpg)

#### DFD Level 1 — Subsystems (`1.0`–`6.0`) & Data Stores (`D1`–`D7`)

![CampusBite DFD Level 1 System Overview](docs/diagrams/dfd-level-1.jpg)

Download: [Full-Res JPEG (`dfd-level-1.jpg`)](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/dfd-level-1.jpg) · [A4 Print JPEG (`dfd-level-1-a4.jpg`)](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/a4/dfd-level-1-a4.jpg)

#### DFD Level 2 — Order Checkout (`3.1`–`3.3`), Dual Payment / Custom QR (`4.1`–`4.4`) & Kitchen Routing (`5.1`–`5.2`)

![CampusBite DFD Level 2 Transaction and Fulfillment Decomposition](docs/diagrams/dfd-level-2.jpg)

Download: [Full-Res JPEG (`dfd-level-2.jpg`)](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/dfd-level-2.jpg) · [A4 Print JPEG (`dfd-level-2-a4.jpg`)](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/a4/dfd-level-2-a4.jpg)

---

## Role-Based Portals

| Portal | Route(s) | Allowed Roles | Capabilities |
| --- | --- | --- | --- |
| **Public Storefront** | `/`, `/menu`, `/menu/[id]`, `/about` | Everyone | Live canteen open/closed status, announcement banner, category & Veg/Non-Veg filtering, price-cap & MySQL case-insensitive search, dish details (allergens, ingredients, prep time). |
| **Student Portal & Checkout** | `/student/dashboard`, `/checkout` | `STUDENT`, `ADMIN` | Persistent MySQL cart & drawer, pickup slot selector, Razorpay Checkout OR **Custom UPI QR & Itemized Bill**, **Pay via QR Bill** modal on unpaid online orders, Switch to Cash fallback, 7-state progress tracker, printable receipts, quick reorder, notifications, profile editor. |
| **Kitchen Display System** | `/kitchen` | `KITCHEN`, `ADMIN` | 4-column Kanban board (`New Orders`, `Preparing`, `Ready for Pickup`, `Completed` in last 24h) with 10-second auto-sync and server-validated transitions; isolated from admin financials and unpaid `PAYMENT_PENDING` orders. |
| **Admin SaaS Portal** | `/admin/dashboard` | `ADMIN` | Live KPIs, Recharts visualizations (Revenue Trend, Orders Volume, Top Dishes, Order/Payment Distributions), order management (`Accept`/`Reject` including `PAYMENT_PENDING` custom QR orders), full Menu & Category CRUD with Cloudinary/local upload, student status toggles, payment & refund ledger, canteen hours/tax/service fee/announcement settings. |

---

## Database Schema (MySQL 8 + Prisma 6)

Defined in `prisma/schema.prisma` with baseline migration `prisma/migrations/20261215082839_init`:

| Model | Purpose | Key Fields & Constraints |
| --- | --- | --- |
| `User` | Accounts (`STUDENT`, `KITCHEN`, `ADMIN`) | `email` (unique), `passwordHash`, `role`, `isActive`, `collegeId`, `campusId` |
| `OAuthAccount` | Linked external logins (Google) | Unique `(provider, providerAccountId)`, cascades on `User` delete |
| `PasswordResetToken` | Expiring password recovery tokens | `tokenHash` (unique), `expiresAt`, `usedAt` |
| `Category` | Menu groupings | `name` (unique), `slug` (unique), `isActive`, `sortOrder` |
| `FoodItem` | Menu catalog items | `price` (`Decimal(10,2)`), `description`/`ingredients`/`allergens` (`Text`), `isVeg`, `isAvailable`, `isFeatured` |
| `Cart` & `CartItem` | Persistent server-side shopping cart | One `Cart` per `userId`, unique `(cartId, foodItemId)` |
| `Order` & `OrderItem` | Placed orders & immutable price snapshots | `orderNumber` (unique), `Decimal(10,2)` breakdown (`subtotal`, `discount`, `tax`, `serviceCharge`, `totalAmount`), `paymentMethod`, `paymentStatus`, `orderStatus` |
| `Payment` | Gateway transaction attempts | `providerOrderId` (unique), `providerPaymentId` (unique), `internalRef` (unique), `status`, `transactionReference` (UTR/RRN), `expiresAt`, `rawPayload` (`Json`) |
| `PaymentWebhookEvent` | Idempotent webhook log | `eventId` (unique), `eventType`, `signatureVerified`, `processingStatus`, `payload` (`Json`) |
| `Refund` | Partial & full payment refunds | `providerRefundId` (unique), `amount`, `reason` (`Text`), `status`, `initiatedById` |
| `Notification` | User activity alerts | `userId`, `title`, `message` (`Text`), `type`, `isRead` |
| `AuditLog` | Compliance & trace log | `actorId`, `action`, `entityType`, `entityId`, `metadata` (`Json`) |
| `CanteenSettings` | Singleton platform configuration (`id="default"`) | `canteenName`, `isOpen`, `openingTime`, `closingTime`, `taxRatePercent`, `serviceChargeFlat`, `allowCashPayment`, `pickupSlots` (`Json`), `announcementText` |

---

## Project Structure

```text
CampusBite/
├── Dockerfile                      # Multi-stage Node 22 build + runner for Railway
├── docker-compose.yml              # Local MySQL 8 container (port 3306, healthcheck)
├── railway.json                    # Railway build/deploy & /api/health configuration
├── vercel.json                     # Vercel security headers & Prisma build command
├── docs/
│   ├── UPI_PAYMENT_GUIDE.md        # Detailed Razorpay & UPI payment operations guide
│   └── diagrams/                   # ER & DFD (0, 1, 2) JPEGs, a4/ 300-DPI sheets, A4 vector PDF & ZIP
├── prisma/
│   ├── schema.prisma               # MySQL 8 Prisma schema (15 models)
│   ├── seed.ts                     # Seeds demo users, settings, categories, menu & sample orders
│   └── migrations/                 # MySQL migration history (20261215082839_init)
├── public/
│   ├── images/
│   │   └── payment-qr.jpg          # Custom UPI QR code rendered on unpaid online checkout bills
│   └── uploads/                    # Local fallback directory for admin-uploaded dish photos
├── scripts/
│   └── railway-start.mjs           # Resolves MYSQL_* -> DATABASE_URL, runs migrate deploy, seeds empty DB
├── src/
│   ├── proxy.ts                    # Edge/Next 16 route & role protection middleware
│   ├── types/index.ts              # Shared DTO types
│   ├── app/
│   │   ├── (auth)/                 # /login, /register, /forgot-password
│   │   ├── menu/                   # /menu, /menu/[id]
│   │   ├── checkout/               # /checkout
│   │   ├── student/dashboard/      # /student/dashboard
│   │   ├── kitchen/                # /kitchen
│   │   ├── admin/dashboard/        # /admin/dashboard
│   │   └── api/                    # Route handlers for auth, food, cart, orders, payments, kitchen, admin
│   ├── components/
│   │   ├── cart/                   # CheckoutClient
│   │   ├── dashboard/              # StudentDashboardClient, KitchenBoardClient, AdminDashboardClient, AdminCharts
│   │   ├── food/                   # MenuExplorer, FoodCard, FoodDetailClient
│   │   ├── home/                   # HomeClient
│   │   ├── layout/                 # Navbar, Footer
│   │   ├── orders/                 # CustomQrBill, OrderReceiptModal, OrderStatusTracker
│   │   ├── providers/              # AppProvider
│   │   └── ui/                     # Button, Badge, Modal
│   ├── lib/
│   │   ├── auth/                   # jwt.ts, session.ts, api-helpers.ts
│   │   ├── db/prisma.ts            # Prisma singleton & runSerializableTransaction (P2034 retry)
│   │   ├── payments/               # gateway.ts, razorpay.ts, razorpay-client.ts, state-machine.ts, providers/
│   │   ├── utils/                  # format.ts, order-status.ts, origin.ts, rate-limit.ts, logger.ts
│   │   └── validations/schemas.ts  # Zod request schemas
│   └── services/                   # food, cart, order, payment, analytics, settings
└── tests/
    ├── unit/                       # pricing, validations, order-status, razorpay, payment-state-machine
    ├── integration/                # services & payments integration suites against MySQL
    └── e2e/                        # campusbite.spec.ts (Playwright end-to-end flows)
```

---

## API Endpoints Reference

| Group | Method & Endpoint | Access | Description |
| --- | --- | --- | --- |
| **Health & Public Settings** | `GET /api/health` | Public | Verifies MySQL connectivity, dish/category counts & integration flags |
| | `GET /api/settings/public` | Public | Returns canteen open status, hours, pickup slots, announcements & cash flag |
| **Authentication & Profile** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` | Public | Account registration, credential login & cookie sign-out |
| | `GET /api/auth/me` | Authenticated | Returns current logged-in user session profile |
| | `GET /api/auth/google`, `GET /api/auth/google/callback` | Public | Optional Google OAuth 2.0 login flow |
| | `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` | Public | Token-based password reset workflow |
| | `PATCH /api/profile`, `PATCH /api/profile/password` | Authenticated | Updates user name/phone or rotates account password |
| **Catalog & Cart** | `GET /api/categories`, `GET /api/food`, `GET /api/food/[id]` | Public | Lists categories and searches/filters menu items |
| | `GET /api/cart`, `POST /api/cart/items`, `PATCH / DELETE /api/cart/items/[id]` | Authenticated | Manages persistent MySQL cart & pricing summary |
| **Student Orders & Alerts** | `GET / POST /api/orders` | Authenticated | Lists student's orders or creates order from cart inside `Serializable` TX |
| | `GET /api/orders/[id]`, `PATCH /api/orders/[id]/cancel` | Owner / Admin | Views order details or cancels `PENDING` / `PAYMENT_PENDING` orders |
| | `PATCH /api/orders/[id]/switch-to-cash` | Owner / Admin | Switches unpaid online/QR order to Cash on Pickup (`PENDING`) |
| | `GET /api/orders/[id]/payment` | Owner / Admin | Lists payment attempts for an order |
| | `GET / PATCH /api/notifications` | Authenticated | Reads or marks in-app notifications as read |
| **Payments & Webhooks** | `POST /api/payments/create-order` (alias `/api/payments/create`) | Owner / Admin | Creates or reuses an unexpired Razorpay gateway order (or returns `503` if unset) |
| | `POST /api/payments/verify` | Owner / Admin | Verifies Razorpay HMAC-SHA256 payment signature & confirms order |
| | `POST /api/webhooks/razorpay` (alias `/api/payments/webhook`) | Razorpay HMAC | Idempotently processes `payment.captured`, `order.paid`, `payment.failed`, refunds |
| | `GET /api/payments/[paymentId]`, `POST .../retry`, `POST .../cancel` | Owner / Admin | Inspects, retries, or cancels gateway payment attempts |
| | `GET /api/payments/[paymentId]/refunds`, `POST .../refund` | Owner / Admin (`refund` = Admin) | Lists refunds or issues partial/full refund |
| **Kitchen** | `GET /api/kitchen/orders` | `KITCHEN`, `ADMIN` | Lists active kitchen queue (excludes unpaid `PAYMENT_PENDING` orders) |
| | `PATCH /api/kitchen/orders/[id]/status` | `KITCHEN`, `ADMIN` | Advances preparation/pickup statuses |
| **Admin Management** | `GET /api/admin/analytics` | `ADMIN` | Aggregated KPIs, revenue trends, top dishes & distributions |
| | `GET /api/admin/orders`, `GET / DELETE /api/admin/orders/[id]`, `PATCH .../status` | `ADMIN` | Searches, inspects, accepts/updates/rejects, or deletes orders (including `PAYMENT_PENDING`) |
| | `GET / POST /api/admin/food`, `PATCH / DELETE /api/admin/food/[id]` | `ADMIN` | Creates, edits, toggles availability, or removes menu items |
| | `GET / POST /api/admin/categories`, `PATCH / DELETE /api/admin/categories/[id]` | `ADMIN` | Manages food categories |
| | `GET /api/admin/students`, `PATCH /api/admin/students/[id]` | `ADMIN` | Lists student accounts and toggles active status |
| | `GET /api/admin/payments` | `ADMIN` | Lists gateway payment ledger |
| | `GET / PATCH /api/admin/settings` | `ADMIN` | Configures canteen hours, tax rate, service fee, cash toggle, slots & announcements |
| | `POST /api/admin/upload` | `ADMIN` | Uploads menu images to Cloudinary or validated `/public/uploads` |

---

## Local Development Setup

### Prerequisites
- **Node.js `>=20.9.0`**
- **Docker** (for the included `mysql:8` container) or an existing **MySQL 8** server

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/2006anand/CampusBite.git
cd CampusBite
npm install
```

### 2. Configure Environment Variables
```bash
cp .env.example .env
```
Update `AUTH_SECRET` (e.g. `openssl rand -base64 32`) and confirm `DATABASE_URL` in `.env` (default points to local Docker MySQL: `mysql://root:password@localhost:3306/campusbite`).

### 3. Start Local MySQL 8
```bash
npm run db:start
```
This launches `campusbite-mysql` (`mysql:8`) via `docker-compose.yml` on port `3306` with healthchecks and a persistent volume (`campusbite_mysql_data`).

### 4. Run Migrations & Seed Initial Data
```bash
npx prisma migrate dev
npm run db:seed
```

Set `SEED_ADMIN_PASSWORD`, `SEED_KITCHEN_PASSWORD`, and `SEED_STUDENT_PASSWORD` in `.env` (or your hosting environment variables) before running `prisma/seed.ts` in production; otherwise random initial passwords are generated automatically in production environments.

#### Seeded Accounts (`prisma/seed.ts`)
| Role | Email (Username) | Password Source | Portal Path |
| --- | --- | --- | --- |
| **Admin** | `admin@campusbite.edu` | `SEED_ADMIN_PASSWORD` env var (local dev fallback in non-production) | `/admin/dashboard` |
| **Kitchen** | `kitchen@campusbite.edu` | `SEED_KITCHEN_PASSWORD` env var (local dev fallback in non-production) | `/kitchen` |
| **Student** | `aarav@campusbite.edu` (plus `priya@campusbite.edu`, `rohan@campusbite.edu`) | `SEED_STUDENT_PASSWORD` env var (local dev fallback in non-production) | `/student/dashboard` |

### 5. Start the App
```bash
npm run dev
# Open http://localhost:3000
```

---

## Environment Variables

Defined in `.env.example`:

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | **Yes** | MySQL 8 connection string (e.g. `mysql://root:password@localhost:3306/campusbite`) |
| `AUTH_SECRET` | **Yes** | Random 32+ char signing secret for JWT session cookies |
| `NEXT_PUBLIC_APP_URL` | **Yes** | Public origin URL (e.g. `http://localhost:3000` or your deployed URL) |
| `RAZORPAY_KEY_ID` | Optional | Razorpay API Key ID. When omitted, Pay Online uses the Custom UPI QR & Itemized Bill |
| `RAZORPAY_KEY_SECRET` | Optional | Razorpay API Key Secret for order creation & payment signature verification |
| `RAZORPAY_WEBHOOK_SECRET` | Optional | Secret for verifying Razorpay webhook HMAC-SHA256 signatures |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Optional | Public Razorpay key exposed to checkout client |
| `GOOGLE_CLIENT_ID` | Optional | Enables **Continue with Google** OAuth 2.0 |
| `GOOGLE_CLIENT_SECRET` | Optional | Google OAuth client secret (callback: `<APP_URL>/api/auth/google/callback`) |
| `CLOUDINARY_CLOUD_NAME` | Optional | Enables Cloudinary dish photo uploads (falls back to `/public/uploads`) |
| `CLOUDINARY_API_KEY` | Optional | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Optional | Cloudinary API secret |
| `SEED_ADMIN_PASSWORD` | Production recommended | Initial password for `admin@campusbite.edu` when running `prisma/seed.ts` |
| `SEED_KITCHEN_PASSWORD` | Production recommended | Initial password for `kitchen@campusbite.edu` when running `prisma/seed.ts` |
| `SEED_STUDENT_PASSWORD` | Optional | Initial password for seeded student accounts when running `prisma/seed.ts` |
| `SEED_SINGLE_ADMIN` | Production optional | Set `"true"` to seed only the single Admin account (`admin@campusbite.edu`) without separate kitchen staff |

---

## NPM Scripts & Automated Testing

| Script | Command | Purpose |
| --- | --- | --- |
| `npm run dev` | `next dev` | Start Next.js development server |
| `npm run build` | `prisma generate && next build` | Generate Prisma Client and build production bundle |
| `npm run start` | `next start` | Start built Next.js server |
| `npm run start:railway` | `node scripts/railway-start.mjs` | Resolve MySQL env, run `prisma migrate deploy`, seed if DB empty, start server |
| `npm run lint` | `eslint` | Run ESLint across repository |
| `npm run db:start` | `docker compose up -d` | Start local MySQL 8 Docker container |
| `npm run db:migrate` | `prisma migrate dev` | Create/apply migrations locally |
| `npm run db:deploy` | `prisma migrate deploy` | Apply pending migrations in production |
| `npm run db:seed` | `tsx prisma/seed.ts` | Populate initial users, settings, categories, dishes & orders |
| `npm test` | `vitest run` | Run Vitest unit + MySQL integration suites (`tests/unit/*`, `tests/integration/*`) |
| `npm run test:e2e` | `playwright test` | Build/start production server on port `3010` and run Playwright Chrome E2E suite |

### Test Suites Included
- **Unit (`tests/unit/`)**: `pricing.test.ts`, `validations.test.ts`, `order-status.test.ts`, `payment-state-machine.test.ts`, `razorpay.test.ts`.
- **MySQL Integration (`tests/integration/`)**: `services.integration.test.ts` (auth, price snapshots, empty cart guard, IDOR & status transitions, case-insensitive MySQL collation search, analytics) and `payments.integration.test.ts` (UPI verification, kitchen isolation, expiry/signature guards, webhook idempotency, partial/full refunds).
- **End-to-End (`tests/e2e/campusbite.spec.ts`)**: Public navigation, Cash checkout -> Kitchen -> Admin flow, Custom UPI QR Bill verification when Razorpay keys are absent, API authorization checks, login session persistence, and responsive layout/image integrity across desktop & mobile viewports.

---

## Deployment Guide

### Option A: Deploy to Railway (Docker + Managed MySQL)

The repository includes `railway.json`, `Dockerfile`, and `scripts/railway-start.mjs` configured for one-click Railway deployments:

1. Create a Railway project from `2006anand/CampusBite`.
2. Add a **MySQL** database service (`+ New -> Database -> Add MySQL`).
3. Configure environment variables on the web service:
   - `DATABASE_URL`: `${{MySQL.MYSQL_URL}}` (Note: `scripts/railway-start.mjs` also accepts `MYSQL_URL`, `MYSQL_PRIVATE_URL`, `MYSQL_PUBLIC_URL`, or individual `MYSQLHOST` / `MYSQLUSER` / `MYSQLPASSWORD` / `MYSQLDATABASE` / `MYSQLPORT` vars).
   - `AUTH_SECRET`: strong 32+ character secret.
   - `NEXT_PUBLIC_APP_URL`: `https://<your-service>.up.railway.app`.
   - `SEED_ADMIN_PASSWORD` & `SEED_KITCHEN_PASSWORD`: strong initial passwords used if seeding an empty database on first boot.
   - Optional integrations: Razorpay, Google OAuth, Cloudinary credentials.
4. On container startup, `npm run start:railway` runs `prisma migrate deploy` (with retries), automatically seeds the database once if `User` and `Category` tables are empty, and starts Next.js listening on `0.0.0.0:$PORT`.
5. Verify healthcheck at `GET https://<your-service>.up.railway.app/api/health`.

### Option B: Deploy to Vercel + Managed MySQL (PlanetScale / Aiven / Railway MySQL)

1. Provision a managed **MySQL 8** database and copy its TLS connection URL.
2. Import the repository into **Vercel** (`vercel.json` configures `npx prisma generate && npm run build` and security headers).
3. Add `DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, and optional **Cloudinary** keys (recommended on serverless hosts since `/public/uploads` is ephemeral).
4. Push schema and initial seed data:
   ```bash
   DATABASE_URL="your-prod-mysql-url" npx prisma migrate deploy
   DATABASE_URL="your-prod-mysql-url" npm run db:seed
   ```
5. Verify `GET https://<your-app>.vercel.app/api/health` and configure your Razorpay webhook URL (`https://<your-app>.vercel.app/api/webhooks/razorpay`) if using Razorpay.

---

## Related Documentation

- [`docs/diagrams/CampusBite-Architecture-Diagrams-A4.pdf`](docs/diagrams/CampusBite-Architecture-Diagrams-A4.pdf) — Printable 4-page **ISO A4** vector booklet combining the ER diagram and DFD Levels 0–2 ([Download ZIP](https://github.com/2006anand/CampusBite/raw/main/docs/diagrams/CampusBite-Diagrams.zip)).
- [`docs/UPI_PAYMENT_GUIDE.md`](docs/UPI_PAYMENT_GUIDE.md) — Deep dive into Razorpay Checkout, UPI Intent, webhook signatures, and refund operations.
- [`DEVELOPMENT.md`](DEVELOPMENT.md) — Phase-by-phase build tracker and environment notes.
