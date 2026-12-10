# Flumex: course and workshop booking platform

Book paid **recorded courses** and **live workshops** (limited seats) and pay with **Razorpay (test mode)**. Admins manage courses and watch bookings and payments. Two users can never get the last seat, and a payment that succeeds at Razorpay always ends in a confirmed booking or a refund.

![Course listing](docs/screenshots/02-course-listing.png)

## 1. Features

| Feature                                                                  | Status     |
| ------------------------------------------------------------------------ | ---------- |
| Register, login, logout with rotating refresh tokens                     | ✅         |
| Roles (student, admin) enforced on the server                            | ✅         |
| Course listing, search, filters and details                              | ✅         |
| Recorded courses (video for buyers only) and live workshops              | ✅         |
| Booking with atomic seat reservation, cancel and hold expiry             | ✅         |
| Razorpay order, server-side signature verification and payment history   | ✅         |
| Webhook with signature check and duplicate protection                    | ✅         |
| Reconciliation and refunds for late payments                             | ✅         |
| Admin: manage courses and capacity, view bookings and payments           | ✅         |
| Mock mode (no backend needed), seed script, webhook simulator, 177 tests | ✅         |
| Google sign-in, for faster login                                         | ❌ Planned |
| Email notifications                                                      | ❌ Planned |

## 2. Tech stack

- **Client:** React 19, Vite, TypeScript, React Router, TanStack Query, React Hook Form, Zod, Tailwind CSS v4, MSW
- **Server:** Node.js, Express 5, TypeScript, Mongoose, Zod, JWT, bcrypt, Razorpay SDK
- **Database:** MongoDB Atlas (transactions need a replica set)

```
apps/client       React app
apps/server       Express API (routes → controllers → services → models)
packages/shared   Types, Zod schemas and constants used by both
docs              API reference, demo script, screenshots
```

## 3. Setup

You need Node.js 22.12 or newer. Run `npm install` first.

**Mock mode** (no database or Razorpay account; payments are simulated):

```bash
cp apps/client/.env.example apps/client/.env
npm run dev:client      # http://localhost:5173
```

**Full mode** (needs a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster and Razorpay test keys):

1. `cp apps/server/.env.example apps/server/.env` and fill in `MONGODB_URI`, `JWT_ACCESS_SECRET` and the Razorpay values.
2. In `apps/client/.env`, set `VITE_USE_MOCKS=false`.
3. Seed and run:

```bash
npm run seed            # safe to run twice
npm run dev             # API on :4000, client on :5173
```

| Role    | Email               | Password    |
| ------- | ------------------- | ----------- |
| Admin   | `admin@example.com` | `Admin@123` |
| Student | `alice@example.com` | `User@123`  |
| Student | `bob@example.com`   | `User@123`  |

The seed includes a workshop with a single seat (`System Design Masterclass`) to demo two users racing for it.

## 4. Razorpay test setup

1. In the Razorpay dashboard, switch to **Test Mode**, create API keys and put them in `apps/server/.env`.
2. For webhooks, expose the API with `ngrok http 4000`. In the dashboard, add a webhook for `https://<ngrok-host>/api/webhooks/razorpay` with the events `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`, `refund.processed` and `refund.failed`. Use the same secret in `RAZORPAY_WEBHOOK_SECRET`.
3. Pay with Razorpay's [test cards](https://razorpay.com/docs/payments/payments/test-card-details/) or [test UPI IDs](https://razorpay.com/docs/payments/payments/test-upi-details/).

Without a tunnel, you can send a signed webhook yourself using the IDs of a real test payment (`--twice` shows that duplicates are skipped):

```bash
npm run webhook:simulate -- --event payment.captured --order order_XXXX --payment pay_YYYY --twice
```

## 5. Environment variables

Server (`apps/server/.env` or `.env.local`):

| Variable                       | Default        | Description                           |
| ------------------------------ | -------------- | ------------------------------------- |
| `MONGODB_URI`                  | required       | Atlas connection string               |
| `CLIENT_ORIGIN`                | required       | Allowed CORS origin                   |
| `JWT_ACCESS_SECRET`            | required       | At least 32 characters                |
| `RAZORPAY_KEY_ID`              | required       | Test key (`rzp_test_…`)               |
| `RAZORPAY_KEY_SECRET`          | required       | At least 16 characters in production  |
| `RAZORPAY_WEBHOOK_SECRET`      | required       | At least 16 characters in production  |
| `NODE_ENV`                     | `development`  | `development`, `production` or `test` |
| `PORT`                         | `4000`         | API port                              |
| `LOG_LEVEL`                    | `debug` in dev | `info` in production                  |
| `TRUST_PROXY`                  | `0`            | Number of reverse proxies             |
| `JWT_ACCESS_TTL`               | `15m`          | Access token lifetime                 |
| `REFRESH_TOKEN_TTL_DAYS`       | `7`            | Login session lifetime                |
| `COOKIE_SECURE`                | `false`        | Always on in production               |
| `BCRYPT_ROUNDS`                | `12`           | Password hashing cost                 |
| `BOOKING_HOLD_MINUTES`         | `15`           | How long an unpaid booking holds      |
| `BOOKING_EXPIRY_GRACE_SECONDS` | `60`           | Extra time before it expires          |
| `MAX_PAYMENT_ATTEMPTS`         | `3`            | Failures before the booking fails     |
| `EXPIRY_SWEEP_INTERVAL_MS`     | `60000`        | Expiry job interval                   |
| `RECONCILE_INTERVAL_MS`        | `300000`       | Reconciliation job interval           |

Client (`apps/client/.env`): `VITE_API_URL` (default `/api`) and `VITE_USE_MOCKS` (`true` or `false`).

## 6. API reference

All endpoints are under `/api`. Amounts are in paise (INR). See [docs/API.md](docs/API.md).

## 7. Design notes

**No double booking.** A seat is taken with one atomic update that only matches while `seatsAvailable > 0`, in the same transaction that creates the booking. A unique index allows one active booking per user per course.

**Booking states.** Only these changes are allowed, each applied once:

| Change                                           | When                                      | Seat      |
| ------------------------------------------------ | ----------------------------------------- | --------- |
| new → `pending`                                  | User books                                | Taken     |
| `pending` → `confirmed`                          | Payment verified                          | Kept      |
| `pending` → `cancelled`                          | User cancels                              | Released  |
| `pending` → `expired`                            | Not paid in time                          | Released  |
| `pending` → `failed`                             | Too many failed payments, or wrong amount | Released  |
| `expired` / `cancelled` / `failed` → `confirmed` | Late payment and a seat is free           | Taken     |
| `expired` / `cancelled` → `failed`               | Late payment and no seat left (refunded)  | No change |

**Payment verification.** The browser's success callback is never trusted. The server checks the signature, then fetches the payment from Razorpay and checks the order, amount and currency. Card details are never stored.

**Webhooks.** The signature is checked against the raw body. Each event ID is stored once, so repeat deliveries are skipped, and a failed one can be retried.

**Recovery.** A payment is confirmed by whichever comes first: the verify call, the webhook, or a reconciliation job that asks Razorpay. The expiry job also checks Razorpay before releasing a seat.

**Authentication.** A 15-minute JWT is kept in memory, and a rotating refresh token in an `httpOnly` cookie. Reusing an old refresh token logs the user out everywhere. Login and register are rate limited.

## 8. Testing

```bash
npm test                # 123 server + 54 client tests
```

No database or Razorpay account is needed: server tests use an in-memory MongoDB and a fake payment gateway. They cover 20 users racing for the last seat, duplicate webhooks, signature checks, late payments and role access. Client tests cover the checkout flow, route guards and course forms.

## 9. Screenshots and demo

See [docs/screenshots/](docs/screenshots), for example [checkout](docs/screenshots/07-checkout-razorpay.png), [my bookings](docs/screenshots/05-my-bookings.png) and [admin courses](docs/screenshots/10-admin-courses.png). The demo walkthrough is in [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).

## 10. Assumptions and limitations

- Only live workshops have a date and a seat limit. Recorded courses have neither.
- Course videos are YouTube, Vimeo or file links shown only to buyers and admins. This is not DRM.
- Admins manage courses but cannot book them.
- INR only, one seat per booking, Razorpay test mode only.
- Webhooks are processed directly, without a queue.
- Rate limiting is per server instance.
- The client and API must be deployed on the same site, because the refresh cookie is `SameSite=Strict`.
- The real Razorpay flow is tested by hand; there are no browser end-to-end tests.
