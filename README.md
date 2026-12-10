# Flumex: course and workshop booking platform

Users browse paid **recorded courses** (videos they watch on Flumex once paid) and **live workshops** (dated sessions with limited seats), book, pay with **Razorpay (test mode)** and see their bookings. Admins manage courses and seats and watch bookings and payments. The focus is on **correct seat accounting and reliable payments**: two users can never get the last seat, and a payment that succeeds at Razorpay always ends in a confirmed booking, even if the browser closes or the server was down at that moment.

![Course listing](docs/screenshots/02-course-listing.png)

## 1. Overview and feature checklist

Legend: ✅ done · ⚠️ partial · ❌ not done (with the reason).

| Area                                                                                           | Status | Notes                                                                                                    |
| ---------------------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------- |
| Shared contract (`@app/shared`: enums, Zod schemas, DTOs, error codes, envelope)               | ✅     | One source of truth for client and server                                                                |
| Auth: register, login, refresh rotation, logout, `/auth/me`                                    | ✅     | In-memory access token, rotating httpOnly refresh cookie, reuse detection                                |
| Roles and route guards (client `GuestRoute`/`ProtectedRoute`/`AdminRoute`, server `authorize`) | ✅     | The server enforces every rule; the client only hides links                                              |
| Course listing, search, filters, details                                                       | ✅     | Published courses only; drafts and unpublished courses return 404                                        |
| Booking with atomic seat reservation                                                           | ✅     | Guarded atomic update + transaction + partial unique index                                               |
| Recorded courses and live workshops                                                            | ✅     | Recorded: video link, no seat limit, video only for buyers; workshop: date, place and seats (section 10) |
| Duplicate and retry safety for bookings                                                        | ✅     | Same user, parallel requests: one booking, one seat                                                      |
| Booking states and state machine                                                               | ✅     | Conditional transitions, status history                                                                  |
| Cancel and hold expiry (background job)                                                        | ✅     | Expiry asks Razorpay before releasing a seat                                                             |
| Razorpay order, verify, failure recording                                                      | ✅     | Amount comes from the booking, never from the client                                                     |
| Webhook with signature check and idempotency                                                   | ✅     | Event-id table plus conditional transitions                                                              |
| Late payment handling (re-take seat, or refund)                                                | ✅     |                                                                                                          |
| Reconciliation (job and `POST /admin/reconcile`)                                               | ✅     |                                                                                                          |
| My Bookings, payment history                                                                   | ✅     | Under `/profile`: dashboard, `/profile/courses`, `/profile/payments` (old URLs redirect)                 |
| Admin: courses CRUD, publish/unpublish, capacity edit                                          | ✅     | Capacity can never drop below the seats already booked                                                   |
| Admin: bookings and payments overview, reconcile button                                        | ✅     |                                                                                                          |
| Mock mode (MSW) that mirrors the real contract                                                 | ✅     | `VITE_USE_MOCKS=true`; one flag to switch                                                                |
| Seed script                                                                                    | ✅     | Idempotent                                                                                               |
| Webhook simulate script                                                                        | ✅     | Includes `--twice` to demo idempotency                                                                   |
| Automated tests                                                                                | ✅     | 175 tests: 123 server (including the race, webhook and recovery cases) and 52 client (section 8)         |
| Admin stats endpoint (`GET /admin/stats`)                                                      | ❌     | Optional in the brief; cut first as planned                                                              |
| Admin cancel of a confirmed booking with refund                                                | ❌     | Optional in the brief; the refund machinery exists (late payments use it) but no admin endpoint calls it |
| Email notifications                                                                            | ❌     | Out of scope                                                                                             |

## 2. Tech stack and repository structure

| Layer    | Choice                                                                                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Monorepo | npm workspaces                                                                                                                 |
| Language | TypeScript (`strict`) everywhere                                                                                               |
| Client   | React 19, Vite, React Router (data router), TanStack Query, React Hook Form + Zod, Axios, Tailwind CSS v4 (`cva`, `cn()`), MSW |
| Server   | Node 22+, Express 5, Mongoose, Zod, `razorpay` SDK, `jsonwebtoken`, `bcrypt`, `helmet`, `cors`, `express-rate-limit`, `pino`   |
| Database | MongoDB Atlas (a replica set, which transactions require)                                                                      |

```
flumex/
├─ apps/
│  ├─ client/            React app: features/{auth,courses,bookings,payments,admin,landing}, mocks/ (MSW)
│  └─ server/            Express API: modules/{auth,users,courses,bookings,payments,webhooks,reconciliation}
│     └─ scripts/        seed.ts, simulate-webhook.ts
├─ packages/shared/      enums, Zod schemas, DTO types, error codes, API envelope (built with tsup)
├─ docs/                 API.md, DEMO_SCRIPT.md, screenshots/
└─ PROMPT.md             the build brief
```

The server is layered: **routes → controllers (HTTP only) → services (all rules and transactions) → models**. External dependencies (payment gateway, clock, config) are injected through `createApp(deps)`, so a fake gateway and a fixed clock can be swapped in.

## 3. Setup

**Prerequisites:** Node.js 22.12 or newer, and a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster (its connection string goes in `MONGODB_URI`). No Docker is needed.

```bash
npm install
```

### Mock mode (no backend, no database)

The client runs against an in-browser mock API (MSW) that implements the same contract, error codes and seat rules, with simulated latency and a fake Razorpay checkout.

```bash
cp apps/client/.env.example apps/client/.env   # VITE_USE_MOCKS=true
npm run dev:client                              # http://localhost:5173
```

Use "Reset demo data" in the yellow banner to restore the fixtures.

### Full mode (real API, Atlas, Razorpay test)

1. Create the server env file. The server reads `apps/server/.env`, and also `apps/server/.env.local` if present. Real environment variables win over `.env.local`, which wins over `.env`. Both files are git-ignored; never put real values in `.env.example`.
   ```bash
   cp apps/server/.env.example apps/server/.env
   ```
   Fill in `MONGODB_URI`, a `JWT_ACCESS_SECRET` of at least 32 characters, and the Razorpay values (section 4). The app refuses to start on invalid configuration and never prints secret values.
2. Point the client at the API: in `apps/client/.env` set `VITE_USE_MOCKS=false`. The Vite dev server proxies `/api` to `http://localhost:4000`, which keeps the refresh cookie same-origin.
3. Seed and run:
   ```bash
   npm run seed     # safe to run twice
   npm run upgrade:recorded   # only for a database seeded before recorded courses existed
   npm run dev      # API on :4000, client on :5173
   ```

Seeded accounts:

| Role  | Email               | Password    |
| ----- | ------------------- | ----------- |
| Admin | `admin@example.com` | `Admin@123` |
| User  | `alice@example.com` | `User@123`  |
| User  | `bob@example.com`   | `User@123`  |

The seed creates eight courses that cover every case: recorded courses with sample videos (Alice owns `React 19 in Practice`, so she can watch it), several live workshops, **one with capacity 1** (`System Design Masterclass (1 seat)`, for the race demo), one sold out, one draft, one unpublished and one in the past, plus sample bookings in the `confirmed`, `pending`, `expired` and `cancelled` states with a consistent `seatsAvailable`.

### Other scripts

| Script                                        | What it does                                           |
| --------------------------------------------- | ------------------------------------------------------ |
| `npm run typecheck`                           | Builds `@app/shared`, then type-checks every workspace |
| `npm run lint` / `npm run format:check`       | ESLint / Prettier                                      |
| `npm run build`                               | Production builds of all workspaces                    |
| `npm test`                                    | All server and client tests                            |
| `npm run test:server` / `npm run test:client` | One side only                                          |
| `npm run test:coverage`                       | Tests with a coverage report                           |
| `npm run webhook:simulate -- …`               | Sends a signed test webhook (section 4)                |

## 4. Razorpay test setup

This project is **test mode only**. In production the server refuses to start unless `RAZORPAY_KEY_ID` begins with `rzp_test_`.

1. In the Razorpay dashboard, switch to **Test Mode** and generate API keys (Account & Settings → API Keys). Put the key id and secret in `apps/server/.env`. The key id is sent to the browser inside the order response; the secret never leaves the server.
2. **Webhook (real events).** Expose the API with a tunnel, for example `cloudflared tunnel --url http://localhost:4000` or `ngrok http 4000`. In the dashboard (Webhooks → Add), set the URL to `https://<tunnel-host>/api/webhooks/razorpay`, choose a secret, and tick `payment.captured`, `payment.failed`, `order.paid` and `refund.processed` (add `payment.authorized` if auto-capture is off). Put the same secret in `RAZORPAY_WEBHOOK_SECRET`.
3. **Test payments.** Use the test card and UPI details from Razorpay's [test card](https://razorpay.com/docs/payments/payments/test-card-details/) and [test UPI](https://razorpay.com/docs/payments/payments/test-upi-details/) pages. Those pages also list the details that make a payment fail, which is how to exercise the failure path.
4. **Webhook simulator (no tunnel).** Signs a payload with your local webhook secret and posts it to the API:
   ```bash
   npm run webhook:simulate -- --event payment.captured --order order_XXXX --payment pay_YYYY
   npm run webhook:simulate -- --event payment.captured --order order_XXXX --payment pay_YYYY --twice   # same event id sent twice
   npm run webhook:simulate -- --event refund.processed --payment pay_YYYY
   ```
   Use ids from a real Razorpay test payment. The server never trusts the webhook body for the outcome: it asks Razorpay for the payment (`fetchPayment`) and confirms only a `captured` one, so made-up ids are not confirmed. The second delivery with `--twice` answers `200` and is skipped.

## 5. Environment variables

`apps/server/.env` or `.env.local` (template: `apps/server/.env.example`). Validated with Zod in `src/config/env.ts`.

| Variable                       | Default                      | Description                                                           |
| ------------------------------ | ---------------------------- | --------------------------------------------------------------------- |
| `NODE_ENV`                     | `development`                | `development`, `production` or `test`                                 |
| `PORT`                         | `4000`                       | API port                                                              |
| `CLIENT_ORIGIN`                | required                     | Allowed CORS origin (credentials on)                                  |
| `LOG_LEVEL`                    | `debug` (dev), `info` (prod) | `fatal` … `trace`, `silent`                                           |
| `TRUST_PROXY`                  | `0`                          | Reverse proxies in front of the API, so rate limits see the client IP |
| `MONGODB_URI`                  | required                     | Atlas connection string; the server verifies it is a replica set      |
| `JWT_ACCESS_SECRET`            | required                     | At least 32 characters                                                |
| `JWT_ACCESS_TTL`               | `15m`                        | Access token lifetime (`30s`, `15m`, `2h`, `7d`)                      |
| `REFRESH_TOKEN_TTL_DAYS`       | `7`                          | Refresh cookie and session lifetime                                   |
| `COOKIE_SECURE`                | `false`                      | Always on in production                                               |
| `BCRYPT_ROUNDS`                | `12`                         | At least 12 in production                                             |
| `RAZORPAY_KEY_ID`              | required                     | Must start with `rzp_test_` in production                             |
| `RAZORPAY_KEY_SECRET`          | required                     | At least 16 characters in production                                  |
| `RAZORPAY_WEBHOOK_SECRET`      | required                     | At least 16 characters in production                                  |
| `BOOKING_HOLD_MINUTES`         | `15`                         | How long a pending booking holds its seat                             |
| `BOOKING_EXPIRY_GRACE_SECONDS` | `60`                         | Extra time past the hold before a booking expires                     |
| `MAX_PAYMENT_ATTEMPTS`         | `3`                          | Failed attempts before a booking is failed and its seat released      |
| `EXPIRY_SWEEP_INTERVAL_MS`     | `60000`                      | Expiry job period                                                     |
| `RECONCILE_INTERVAL_MS`        | `300000`                     | Reconciliation job period                                             |

`apps/client/.env`: `VITE_API_URL` (default `/api`) and `VITE_USE_MOCKS` (`true` or `false`). The client has no Razorpay variable.

## 6. API reference

Base path `/api`, JSON only, one envelope: `{ success: true, data }` or `{ success: false, error: { code, message, details? } }`. Money is an integer in paise with `currency: "INR"`. The endpoint table and error codes are in [docs/API.md](docs/API.md).

## 7. Design notes

### Concurrency: why two users cannot both get the last seat

`createBooking` runs in one MongoDB transaction:

1. **Guarded atomic decrement.** `findOneAndUpdate({ _id, status: 'published', startDate: { $gt: now }, seatsAvailable: { $gt: 0 } }, <decrement seatsAvailable, increment enrolledCount>)`. MongoDB applies a single-document update atomically, so the `seatsAvailable > 0` check and the decrement cannot interleave. When two users race for the last seat, exactly one update matches; the other gets `null` and `SEATS_UNAVAILABLE`. The update is one aggregation-pipeline write (`course.seats.ts`) so the same statement serves both course types: only a workshop has the date and seat guard, a recorded course only counts its learner.
2. **Insert the `pending` booking** (price snapshot, `expiresAt`, `isActive: true`) in the same transaction. If anything fails, everything rolls back, so a seat is never lost without a booking or the reverse.
3. **Partial unique index** `{ user, course }` where `isActive: true`. The database rejects a second active booking from the same user even when two requests arrive together. The loser's transaction aborts (its decrement rolls back) and the existing pending booking is returned. Result: one booking and one seat, whatever the number of retries.

Every seat release (`$inc: +1`) happens in the same transaction as its conditional status change and only when that change applied, so a seat is released at most once.

Admin capacity edits use one pipeline update guarded by `$expr`, so `0 ≤ seatsAvailable ≤ capacity` holds without a race, and capacity cannot drop below the seats already booked.

### Booking states and seat effects

| Transition                                       | Trigger                                                                      | Seat effect |
| ------------------------------------------------ | ---------------------------------------------------------------------------- | ----------- |
| new → `pending`                                  | `POST /bookings`                                                             | take 1      |
| `pending` → `confirmed`                          | verified captured payment (verify, webhook or reconciliation)                | keep        |
| `pending` → `cancelled`                          | user cancels                                                                 | release 1   |
| `pending` → `expired`                            | hold passed with no captured payment (job)                                   | release 1   |
| `pending` → `failed`                             | `MAX_PAYMENT_ATTEMPTS` failed attempts, or amount/currency mismatch          | release 1   |
| `expired` / `cancelled` / `failed` → `confirmed` | late capture, and a seat can be re-taken                                     | take 1      |
| `expired` / `cancelled` → `failed`               | late capture that cannot be honoured (no seat left); the payment is refunded | none        |

Seat effects apply to live workshops. A recorded course has no seat limit: the same transitions only move its `enrolledCount`, and a late capture can always be honoured.

`booking.stateMachine.ts` holds the only allowed transitions. Every change is a conditional update (`updateOne({ _id, status: { $in: allowedFrom } })`) that checks `modifiedCount`, sets `isActive` and appends to `statusHistory`. A transition that no longer applies is a no-op, not an error, and that is what makes retries, duplicate webhooks and the background jobs safe.

### Payment verification

The browser callback is never trusted. `POST /payments/verify` checks the HMAC-SHA256 signature of `order_id|payment_id` with a timing-safe compare, then **fetches the payment from Razorpay** and checks the order id, amount and currency against the booking. An `authorized` payment is captured; only a `captured` one confirms. The order amount is the server's price snapshot, never a value from the client. The client shows "Confirmed" only when the server returns a booking with status `confirmed`; if verification is inconclusive it polls the booking and then says the payment is still processing.

Only whitelisted fields from gateway responses are stored. Card data, VPAs and raw payloads are never stored.

### Webhook idempotency

The route is mounted with `express.raw` **before** `express.json()`, because the signature is computed over the exact raw bytes. After the signature check there are two layers:

1. **Event-id table.** The `x-razorpay-event-id` is inserted as `processing` (unique). A duplicate that is `processed` or `processing` is acknowledged with 200 and skipped. A `failed` one is moved back to `processing` conditionally, so exactly one redelivery wins it.
2. **Conditional transitions underneath.** The `Payment` is upserted on its unique `razorpayPaymentId` and the booking moves through the state machine, so even a duplicate that got past the table changes nothing.

If processing throws, the event is marked `failed` and the API returns 500 so Razorpay redelivers. Processing runs inline; a queue would be the next step at higher volume.

### Reliability and reconciliation

Three layers make sure a successful payment is never lost: **verify** (synchronous) → **webhook** (asynchronous, retried by Razorpay) → **reconciliation** (a scheduled pull from Razorpay, also available as `POST /admin/reconcile`). Reconciliation looks at `pending` bookings with an order and at bookings expired in the last two days, asks Razorpay for the order's payments and settles any captured one through the same `confirmPayment` used by verify and webhook.

- **Late payment.** If the booking already expired, was cancelled or failed, the server tries to re-take a seat atomically and confirm. If the seat is gone, the booking is marked `failed`, the payment becomes `refund_pending` and a refund is requested; it becomes `refunded` when Razorpay confirms (API response or `refund.processed`). A failed refund call is retried by reconciliation.
- **Expiry checks the gateway first.** The expiry job asks Razorpay whether the order has a captured payment before releasing a seat, so a paid booking is never expired because its webhook was late.
- **Concurrent job runs are harmless.** Both jobs only use conditional transitions, so two overlapping runs (or two server instances) cannot release a seat twice or confirm twice. No job lock is needed.

### Token strategy

The **access token** is a 15-minute JWT (`{ sub, role }`) held in memory only on the client, never in `localStorage`. The **refresh token** is a random 256-bit value in an httpOnly, `SameSite=Strict` cookie scoped to `/api/auth` (`Secure` in production). The database stores only its SHA-256 hash, with a TTL index. Every refresh rotates the token and revokes the old one. **Reuse of a revoked token revokes all of that user's sessions** (theft detection). On the client, concurrent 401s with `TOKEN_EXPIRED` share a single refresh and replay once. Login and register are rate limited per IP.

### Other server rules

`helmet`, CORS restricted to `CLIENT_ORIGIN`, a 100 kb JSON limit, Zod validation on every request, no raw `req.body` spreads into queries, `passwordHash` never selected or serialised, and queries scoped to the owner unless the caller is an admin. Another user's booking returns 404, not 403, so ids cannot be probed.

## 8. Testing

```bash
npm test                 # everything
npm run test:server      # server only
npm run test:client      # client only
npm run test:coverage    # with coverage
```

No database, Razorpay account or env file is needed: each server test file starts its own in-memory MongoDB replica set and uses a fake payment gateway and a controllable clock. The first run may download a MongoDB binary.

**Server** (Vitest + Supertest, 123 tests, about 87% line coverage)

| File               | What it proves                                                                                                                                                                                                                    |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth.test.ts`     | Register and login, the password hash never leaves the server, 401 / `TOKEN_EXPIRED` / 403, refresh rotation, reuse detection, logout, rate limiting                                                                              |
| `bookings.test.ts` | **20 users racing for the last seat: exactly one wins**; 10 parallel requests from one user: one booking; cancel releases once; expiry asks the gateway first; capacity edits keep the invariant; another user's booking is a 404 |
| `payments.test.ts` | Idempotent orders, amount from the booking, signature and amount checks, verify twice or verify plus webhook gives one payment                                                                                                    |
| `webhooks.test.ts` | Bad signature rejected, duplicate deliveries (also in parallel) processed once, a 500 followed by a successful redelivery                                                                                                         |
| `courses.test.ts`  | Popular and most-enrolled ranking; recorded courses: no schedule or seats, the video link never public, only buyers and admins can fetch it, type rules on create and edit                                                        |
| `recovery.test.ts` | Late capture re-takes a seat or refunds once; reconciliation confirms a booking whose verify and webhook never arrived                                                                                                            |

**Client** (Vitest + React Testing Library, 52 tests): the checkout state machine, the checkout page (says "Confirmed" only after the server does), the route guards, the account menu by role, the booking rules for both course types and `CourseForm` validation for both types. This is a deliberately small set aimed at the risky parts, about 23% line coverage.

Not covered by automated tests: a real call to Razorpay. Check that by hand with [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).

## 9. Screenshots and demo video

Screenshots (captured in mock mode, except the Razorpay checkout, which is the real test-mode popup) are in [docs/screenshots/](docs/screenshots):

|                                                                                            |                                                                 |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| [Landing](docs/screenshots/01-landing.png)                                                 | [Course listing](docs/screenshots/02-course-listing.png)        |
| [Login](docs/screenshots/03-login.png)                                                     | [Course details](docs/screenshots/04-course-details.png)        |
| [My bookings](docs/screenshots/05-my-bookings.png)                                         | [Checkout](docs/screenshots/06-checkout.png)                    |
| [Razorpay checkout (test mode)](docs/screenshots/07-checkout-razorpay.png)                 | [Booking confirmed](docs/screenshots/08-checkout-confirmed.png) |
| [Payment history](docs/screenshots/09-payment-history.png)                                 | [Admin courses](docs/screenshots/10-admin-courses.png)          |
| [Admin course form](docs/screenshots/11-admin-course-form.png)                             | [Admin bookings](docs/screenshots/12-admin-bookings.png)        |
| [Admin payments and reconciliation](docs/screenshots/13-admin-payments-reconciliation.png) |                                                                 |

Demo video: _link to be added after recording_. The script is in [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).

## 10. Assumptions and known limitations

- **Two kinds of item.** The brief gives every item a date and a capacity. Here only **live workshops** do: they have a start date, a place, a capacity and `seatsAvailable`, and every seat, concurrency and expiry rule in section 7 applies to them. **Recorded courses** are videos watched on the platform after payment, so they have no date and no seat limit (`startDate`, `capacity` and `seatsAvailable` are `null`); they still go through the same booking, payment, webhook and reconciliation flow. The video link is a pasted YouTube, Vimeo or direct file URL, served only to buyers and admins. A YouTube or Vimeo link should be unlisted; it is not DRM.
- **Admins manage, learners book.** `POST /bookings` is refused for admins (403); admins see, but do not change, bookings and payments.
- Single currency (INR); one seat per booking.
- Razorpay **test mode only**; there is no live-mode path.
- Webhooks are processed inline (no queue). Reconciliation covers anything missed.
- No email notifications.
- Admin cancellation of a confirmed booking (with refund) is not implemented.
- No `GET /admin/stats`.
- Tests use a fake payment gateway; the real Razorpay integration is checked by hand. There are no browser end-to-end tests.
- Times are stored in UTC and shown in the browser's local time zone.
- The refresh cookie is `SameSite=Strict`, so the client and API must share a site; the Vite proxy handles this in development. Deploy them behind one origin or the same registrable domain.
- Rate limiting is in memory per process; behind several instances it would need a shared store.
- The seed only creates a course's sample bookings when the course is first created, so re-running it never alters existing data.
