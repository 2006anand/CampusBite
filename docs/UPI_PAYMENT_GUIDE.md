# CampusBite Production UPI Payment Architecture & Operations Guide

## 1. Architecture Overview

CampusBite uses a **Gateway Abstraction Layer** (`src/lib/payments/gateway.ts`) backed by **Razorpay Standard Checkout** (`src/lib/payments/providers/razorpay.provider.ts`), isolated from order and cart business logic.

```
Student Cart ─▶ POST /api/orders (server-side pricing, orderStatus = PAYMENT_PENDING)
                     │
                     ▼
        POST /api/payments/create-order (server creates Razorpay order in paise + internalRef + 15m expiry)
                     │
                     ▼
        Razorpay Standard Checkout (UPI Intent / Dynamic UPI QR / Cards / NetBanking)
              │                                    │
   (Browser Callback)                   (Authoritative Webhook)
              ▼                                    ▼
 POST /api/payments/verify            POST /api/payments/webhook (or /api/webhooks/razorpay)
  - Timing-safe HMAC-SHA256            - Raw body HMAC-SHA256 verification
  - Fetches Razorpay payment           - PaymentWebhookEvent idempotency by eventId
  - Matches amount, currency, UTR      - Out-of-order & duplicate delivery safe
              │                                    │
              └──────────────▶ Serializable DB Transaction ◀──────────────┘
                                 - Payment -> PAID
                                 - Order -> paymentStatus=PAID, orderStatus=CONFIRMED
                                 - Kitchen & Student Notifications + AuditLog
```

**Core Security Guarantee:** Only orders whose `orderStatus` is `CONFIRMED` (paid online) or `PENDING` (admin-enabled Cash on Pickup) appear on the `/kitchen` board. Unpaid `PAYMENT_PENDING` orders never reach the kitchen.

---

## 2. Database Schema & Payment State Machine

Implemented in `prisma/schema.prisma` (migration `20261211233800_upi_payments_and_refunds`):
- **`Payment`**: `id`, `orderId`, `userId`, `collegeId`, `canteenId`, `internalRef`, `provider`, `providerOrderId`, `providerPaymentId`, `paymentMethod`, `amount`, `currency`, `status`, `gatewaySignature`, `transactionReference` (UPI RRN/UTR), `failureCode`, `failureDescription`, `expiresAt`, `paidAt`.
- **`PaymentWebhookEvent`**: `id`, `provider`, `eventId` (unique), `eventType`, `payload`, `signatureVerified`, `processingStatus`, `processedAt`, `failureReason`.
- **`Refund`**: `id`, `paymentId`, `orderId`, `providerRefundId` (unique), `amount`, `reason`, `status`, `initiatedById`, `initiatedAt`, `processedAt`.

State machine (`src/lib/payments/state-machine.ts`):
- `CREATED` / `PENDING` / `AUTHORIZED` → `PAID` | `FAILED` | `CANCELLED` | `EXPIRED`
- `FAILED` / `CANCELLED` → `PENDING` (only via `/api/payments/:paymentId/retry` creating a fresh gateway order; never jumps directly to `PAID`)
- `EXPIRED` → terminal (never silently reused)
- `PAID` / `CAPTURED` → `REFUND_PENDING` | `PARTIALLY_REFUNDED` | `REFUNDED`
- `PARTIALLY_REFUNDED` → `REFUND_PENDING` | `REFUNDED`
- `REFUNDED` → terminal

---

## 3. API Endpoints

| Method & Path | Auth | Purpose |
| --- | --- | --- |
| `POST /api/payments/create-order` (`alias: /api/payments/create`) | Student/Admin (Owner) | Validates order & creates/reuses unexpired Razorpay order (15-min expiry) |
| `POST /api/payments/verify` | Student/Admin (Owner) | Verifies HMAC-SHA256 signature + fetches Razorpay payment details + confirms order |
| `POST /api/payments/webhook` (`alias: /api/webhooks/razorpay`) | Razorpay HMAC | Idempotent authoritative webhook processor (`payment.captured`, `order.paid`, `payment.failed`, `refund.*`) |
| `GET /api/payments/:paymentId` | Owner / Admin | Fetch payment details & refund history |
| `GET /api/orders/:id/payment` | Owner / Admin | Fetch all payment attempts for an order |
| `POST /api/payments/:paymentId/retry` | Owner / Admin | Safely closes failed/cancelled/expired attempt and issues a fresh gateway order |
| `POST /api/payments/:paymentId/cancel` | Owner / Admin | Marks abandoned checkout attempt `CANCELLED` |
| `POST /api/payments/:paymentId/refund` | **Admin Only** | Initiates full or partial Razorpay refund with refundable balance guard |
| `GET /api/payments/:paymentId/refunds` | Owner / Admin | Lists refund records for a payment |

---

## 4. Razorpay Dashboard & Merchant Onboarding

### Merchant Onboarding
1. Register a Razorpay Business account and complete KYC (PAN, GST/Shop Act if applicable, college/canteen bank settlement account).
2. Under **Account & Settings → Payment Methods**, ensure **UPI (Intent + Collect/QR)** is activated on the merchant profile.
3. For multi-vendor campuses with independent canteen owners, onboard each vendor as a **Razorpay Route Linked Account** rather than collecting funds into a personal account.

### Test Mode vs. Live Mode Credentials
- **Test Mode** (Development / Staging):
  1. Switch Razorpay Dashboard toggle to **Test Mode**.
  2. Generate API Keys under **Settings → API Keys** (`rzp_test_...`).
  3. Set in `.env`:
     ```env
     RAZORPAY_KEY_ID="rzp_test_xxxxxxxxxxxx"
     RAZORPAY_KEY_SECRET="your_test_secret"
     RAZORPAY_WEBHOOK_SECRET="your_test_webhook_secret"
     NEXT_PUBLIC_RAZORPAY_KEY_ID="rzp_test_xxxxxxxxxxxx"
     ```
- **Live Mode** (Production on Vercel):
  1. Switch Razorpay Dashboard toggle to **Live Mode** after KYC approval.
  2. Generate Live API Keys (`rzp_live_...`) and a separate Live Webhook Secret.
  3. Configure all four variables in **Vercel → Project Settings → Environment Variables**. Never commit `.env` or expose `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` to client components.

### UPI Intent & Dynamic UPI QR Configuration
CampusBite passes `config.display.blocks.upi` (`src/lib/payments/razorpay-client.ts`) to Razorpay Standard Checkout so **Pay via UPI / QR** appears first across Android/iOS (UPI Intent apps: GPay, PhonePe, Paytm, BHIM) and Desktop browsers (Dynamic UPI QR). No client-side deep links or manual UTR inputs are trusted.

---

## 5. Webhook Setup & Local Testing

### Production Webhook URL
In **Razorpay Dashboard → Settings → Webhooks → Add New Webhook**:
- **Webhook URL**: `https://your-domain.vercel.app/api/payments/webhook` (or `/api/webhooks/razorpay`)
- **Secret**: Strong random string matching `RAZORPAY_WEBHOOK_SECRET`
- **Active Events**:
  - `payment.captured`
  - `payment.failed`
  - `order.paid`
  - `refund.created`
  - `refund.processed`
  - `refund.failed`

### Local Webhook Testing
1. Start CampusBite locally (`npm run db:start` and `npm run start -- -p 3000`).
2. Expose port `3000` with a tunnel (`ngrok http 3000` or `cloudflared tunnel --url http://localhost:3000`).
3. Temporarily register `https://<tunnel-host>/api/payments/webhook` in Razorpay **Test Mode** Webhooks.

---

## 6. Testing a UPI Payment in Test Mode

1. Set valid Test Mode keys (`rzp_test_...`) in `.env` and restart the server.
2. Sign in as a student (`aarav@campusbite.edu` / `Student@123`).
3. Add items from `/menu` and go to `/checkout`.
4. Select **Pay Online (UPI Intent, Dynamic QR, Cards via Razorpay)** and click **Pay & Confirm**.
5. In Razorpay Test Checkout, choose **UPI** and use Razorpay's official test VPA `success@razorpay` (to test success) or `failure@razorpay` (to test failure & safe retry).
6. Verify:
   - Success screen displays Order Number, Payment ID, UPI Reference, and **Track Order Live**.
   - `/kitchen` immediately receives the `CONFIRMED` paid order.
   - `/admin/dashboard` → **Payments** shows the verified payment record with **Refund** capability.

---

## 7. Production Deployment Checklist

- [ ] Switch `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, and `RAZORPAY_WEBHOOK_SECRET` to **Live Mode** keys in Vercel.
- [ ] Run `npx prisma migrate deploy` against production Railway MySQL / PlanetScale / Aiven MySQL.
- [ ] Verify `GET https://your-domain.vercel.app/api/health` returns `integrations.razorpay: true` and `database: "connected"`.
- [ ] Register production webhook URL and verify a ₹1 live test order + full refund from Admin Dashboard.

---

## 8. Troubleshooting Common Failures

- **`503 RAZORPAY_NOT_CONFIGURED`**: One or more of `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID` is missing in `.env` / Vercel env vars.
- **`400 Payment signature verification failed`**: `RAZORPAY_KEY_SECRET` does not match the `RAZORPAY_KEY_ID` mode (e.g., mixing Test Key ID with Live Secret).
- **`401 Invalid webhook signature`**: `RAZORPAY_WEBHOOK_SECRET` does not match the secret configured in Razorpay Dashboard for that mode.
- **Order stuck in `PAYMENT_PENDING`**: Student closed UPI app before completing PIN, or webhook delayed. Student can click **Retry UPI Payment** or **Pay Cash at Pickup** (if enabled) in `/student/dashboard`.
