# Build Prompt: Course & Workshop Booking Platform (MERN + TypeScript + Razorpay)

You are a senior full-stack engineer. Build a production-quality **Online Course & Workshop Booking Platform** as a 2-day practical assessment. Users browse paid courses/workshops, book a seat, pay with **Razorpay (test mode)** and see their bookings. Admins manage courses and seats and monitor bookings and payments.

The assessment is judged on **correctness, security and reliable booking/payment flows** first, then on code quality (reusable, readable, maintainable), then on visual polish. Every rule below is a requirement unless it is marked *optional*.

Build it **frontend first, then backend**, but **contract first**: define the shared types, validation schemas and API contract before any UI, so the frontend is built against the real contract (served by a mock layer) and switches to the real backend with one environment flag and no code changes.

Work **phase by phase** (section 12). At the end of every phase: run typecheck, lint and build, fix every error, give a short summary of what was done and what is left, and **stop for my review** before starting the next phase.

---

## 1. Tech stack

Use the latest stable versions.

| Layer | Choice |
|---|---|
| Monorepo | npm workspaces: `apps/client`, `apps/server`, `packages/shared` |
| Language | TypeScript everywhere, `strict: true`, no `any` (use `unknown` and narrow) |
| Frontend | React 19 + Vite, React Router (data router), TanStack Query, React Hook Form + Zod resolver, Axios |
| Styling | **Tailwind CSS v4** (`@tailwindcss/vite`, `@import "tailwindcss"`, design tokens in `@theme`), `clsx` + `tailwind-merge` via a `cn()` helper, `class-variance-authority` for component variants |
| Mocking (frontend phase) | MSW (Mock Service Worker), enabled only when `VITE_USE_MOCKS=true` |
| Backend | Node.js (LTS) + Express 5, Mongoose, Zod validation, `razorpay` SDK, `jsonwebtoken`, `bcrypt`, `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, `pino` logger |
| Database | MongoDB **Atlas** (free tier). Atlas clusters are replica sets, which transactions require. No Docker anywhere in the project |
| Tests | Vitest + Supertest + `mongodb-memory-server` (`MongoMemoryReplSet`) on the server; Vitest + React Testing Library on the client |
| Quality | ESLint (typescript-eslint, react-hooks), Prettier, `.editorconfig` |

---

## 2. Repository layout

```
flumex/
├─ apps/
│  ├─ client/                 # React + Vite + Tailwind
│  └─ server/                 # Express + Mongoose
├─ packages/
│  └─ shared/                 # enums, Zod schemas, DTO types, error codes, API envelope
├─ docs/
│  └─ screenshots/
├─ package.json               # workspaces + root scripts (dev, build, test, lint, typecheck, seed)
├─ .editorconfig  .prettierrc  .gitignore
└─ README.md
```

`flumex/` must be **its own git repository** (`git init` inside it). Never commit `.env` files; commit `.env.example` files only.

### 2.1 `packages/shared` (single source of truth)

Built with `tsup` (ESM + `.d.ts`), imported as `@app/shared` by both apps.

```
src/
├─ constants/
│  ├─ roles.ts               # Role = 'user' | 'admin'
│  ├─ courseStatus.ts        # 'draft' | 'published' | 'unpublished'
│  ├─ courseType.ts          # 'course' | 'workshop'
│  ├─ bookingStatus.ts       # 'pending' | 'confirmed' | 'cancelled' | 'failed' | 'expired'
│  ├─ paymentStatus.ts       # 'created' | 'authorized' | 'captured' | 'failed' | 'refund_pending' | 'refunded'
│  └─ errorCodes.ts
├─ schemas/                  # Zod: request bodies and query params (client forms + server validation)
│  ├─ auth.schema.ts
│  ├─ course.schema.ts
│  ├─ booking.schema.ts
│  └─ payment.schema.ts
├─ types/                    # DTOs returned by the API (z.infer where possible)
│  ├─ api.ts                 # ApiSuccess<T>, ApiError, Paginated<T>
│  ├─ user.ts  course.ts  booking.ts  payment.ts
└─ index.ts
```

Define enums as `as const` objects plus derived union types, e.g.:

```ts
export const BOOKING_STATUS = {
  PENDING: 'pending', CONFIRMED: 'confirmed', CANCELLED: 'cancelled',
  FAILED: 'failed', EXPIRED: 'expired',
} as const;
export type BookingStatus = (typeof BOOKING_STATUS)[keyof typeof BOOKING_STATUS];
export const SEAT_HOLDING_STATUSES = [BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED] as const;
```

---

## 3. API contract

Base path `/api`. JSON only. All responses use one envelope:

```ts
// success
{ "success": true, "data": T }
// paginated success
{ "success": true, "data": { "items": T[], "page": 1, "limit": 20, "total": 57 } }
// error
{ "success": false, "error": { "code": "SEATS_UNAVAILABLE", "message": "No seats left", "details"?: [...] } }
```

**Error codes** (in `errorCodes.ts`, mapped to HTTP status in one place on the server): `VALIDATION_ERROR` 400, `UNAUTHORIZED` 401, `TOKEN_EXPIRED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `CONFLICT` 409, `ALREADY_BOOKED` 409, `SEATS_UNAVAILABLE` 409, `COURSE_NOT_BOOKABLE` 409, `BOOKING_NOT_PAYABLE` 409, `BOOKING_EXPIRED` 409, `PAYMENT_VERIFICATION_FAILED` 400, `INVALID_WEBHOOK_SIGNATURE` 400, `RATE_LIMITED` 429, `INTERNAL_ERROR` 500.

**Money** is always an integer in the smallest unit (paise) with `currency: 'INR'`. Format only on the client.

### Endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/auth/register` | public | `{ name, email, password }` → `{ user, accessToken }` and sets refresh cookie. Role is always `user`. |
| POST | `/auth/login` | public | `{ email, password }` → `{ user, accessToken }` and sets refresh cookie. Rate limited. |
| POST | `/auth/refresh` | refresh cookie | Rotates the refresh token → `{ user, accessToken }` |
| POST | `/auth/logout` | refresh cookie | Revokes the session, clears the cookie |
| GET | `/auth/me` | user | Current user |
| GET | `/courses` | public | Published only. Query: `search`, `type`, `upcoming=true`, `page`, `limit` (max 50) |
| GET | `/courses/:idOrSlug` | public | Published only (404 otherwise) |
| POST | `/bookings` | user | `{ courseId }` → booking (`pending`, `expiresAt`). See section 6.4 for duplicates and retries |
| GET | `/bookings/me` | user | Own bookings, paginated, newest first, optional `status` filter |
| GET | `/bookings/:id` | owner or admin | Another user's booking returns **404** (not 403) so ids cannot be probed |
| POST | `/bookings/:id/cancel` | owner (pending only) | Releases the seat |
| POST | `/payments/orders` | owner | `{ bookingId }` → `{ orderId, amount, currency, keyId, booking, prefill }`. Idempotent per booking |
| POST | `/payments/verify` | owner | `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }` → updated booking |
| POST | `/payments/failure` | owner | `{ razorpay_order_id, razorpay_payment_id?, code?, description? }` from Checkout `payment.failed`. Records the attempt only |
| GET | `/payments/me` | user | Own payment history |
| POST | `/webhooks/razorpay` | Razorpay (signature) | Raw body. See section 7.4 |
| GET | `/admin/courses` | admin | All statuses, filters + pagination |
| POST | `/admin/courses` | admin | Create (status defaults to `draft`) |
| PATCH | `/admin/courses/:id` | admin | Edit fields, including capacity (section 6.6) |
| PATCH | `/admin/courses/:id/status` | admin | `{ status: 'published' \| 'unpublished' }` |
| DELETE | `/admin/courses/:id` | admin | Only if the course has never had a booking; otherwise 409 telling the admin to unpublish |
| GET | `/admin/bookings` | admin | Filters: `status`, `courseId`, `email`, date range; populated user and course |
| GET | `/admin/payments` | admin | Filters: `status`, `bookingId`, `orderId` |
| POST | `/admin/reconcile` | admin | Runs reconciliation now and returns a summary |
| GET | `/admin/stats` | admin | *optional*: counts by status, revenue captured, seats sold |

---

## 4. Phase 1: Frontend (`apps/client`)

### 4.1 Folder structure (feature-based)

```
src/
├─ app/
│  ├─ App.tsx  providers.tsx          # QueryClientProvider, AuthProvider, Toaster, ErrorBoundary
│  ├─ router.tsx                       # route tree, lazy-loaded pages
│  └─ layouts/ (PublicLayout, AppLayout, AdminLayout)
├─ components/
│  ├─ ui/        # Button, Input, Textarea, Select, Label, FormField, Card, Badge, Modal/Dialog,
│  │             # ConfirmDialog, Spinner, Skeleton, Table, Pagination, Tabs, Alert, Toast
│  └─ feedback/  # LoadingState, EmptyState, ErrorState, PageHeader, QueryBoundary
├─ features/
│  ├─ auth/      api.ts, hooks.ts, AuthProvider.tsx, components/, pages/ (LoginPage, RegisterPage)
│  ├─ courses/   api.ts, hooks.ts, queryKeys.ts, components/ (CourseCard, CourseFilters, SeatIndicator), pages/
│  ├─ bookings/  api.ts, hooks.ts, queryKeys.ts, components/ (BookingStatusBadge, HoldCountdown), pages/
│  ├─ payments/  api.ts, hooks.ts, checkout/ (CheckoutGateway, razorpayCheckout.ts, mockCheckout.tsx)
│  └─ admin/     courses/, bookings/, payments/ (pages + tables + CourseForm)
├─ lib/
│  ├─ apiClient.ts      # axios instance + interceptors
│  ├─ queryClient.ts
│  ├─ loadScript.ts     # loads the Razorpay Checkout script once, returns a Promise
│  ├─ format.ts         # formatMoney(paise, currency), formatDate, formatDateTime
│  └─ cn.ts
├─ routes/ (ProtectedRoute, AdminRoute, GuestRoute)
├─ mocks/
│  ├─ browser.ts  handlers/ (auth, courses, bookings, payments, admin)  db.ts (in-memory fixtures)
└─ main.tsx  index.css (Tailwind import + @theme tokens)
```

Rules:
- Components never call Axios directly. Each feature has `api.ts` (typed request functions) → `hooks.ts` (TanStack Query hooks using a `queryKeys` factory) → components.
- Pages compose; business rules (who can pay, what a status means) live in small pure helpers, e.g. `canPay(booking)`, `isSeatHolding(status)`, not inline in JSX.
- Use path alias `@/` and import types, enums and schemas from `@app/shared`. Never re-declare them.
- Forms: React Hook Form + `zodResolver(sharedSchema)`, so client validation equals server validation. Map server `VALIDATION_ERROR.details` back onto form fields with `setError`.
- Reuse `CourseForm` for create and edit, and one `DataTable` for all admin tables.
- Accessible by default: real `<label>`s, focus states, keyboard-usable dialogs, `aria-live` for async status messages, colour is never the only signal.
- Responsive from 360px up; admin tables become stacked cards on small screens.

### 4.2 Auth on the client

- The access token lives **in memory only** (AuthProvider state plus a module-level getter used by Axios), never in localStorage.
- The refresh token is an httpOnly cookie the JavaScript cannot read. On app start, call `/auth/refresh` to restore the session and show a full-page loader until it settles.
- Axios response interceptor: on a 401 with `TOKEN_EXPIRED`, run **one shared refresh promise** (concurrent 401s wait for the same refresh), then replay the request once. If the refresh fails, clear the auth state and redirect to `/login?redirect=<current>`.
- `withCredentials: true`. In dev, use a Vite proxy (`/api` → server) so cookies are same-origin.
- Route guards: `GuestRoute` (login/register), `ProtectedRoute`, `AdminRoute`. Admin links are hidden for users and the server enforces it as well.

### 4.3 Pages and routes

| Route | Page | Must show |
|---|---|---|
| `/login`, `/register` | Auth forms | Field validation, server error alert, submitting state, redirect back after login |
| `/` | Course listing | Search (debounced), type filter, upcoming toggle, pagination, skeleton cards, empty state, error with retry. Card: title, type, date, price, seats left ("Sold out" badge) |
| `/courses/:slug` | Course details | Full info, seats left, a **Book seat** button whose label follows state: login to book / sold out / already booked (link to booking) / resume payment (existing pending booking) / book |
| `/checkout/:bookingId` | Booking and payment | Summary, amount, **hold countdown** to `expiresAt`, Pay button, every payment state (section 4.4) |
| `/bookings` | My Bookings | Tabs or filter by status, status badges, amount, dates, "Pay now" for pending, "Cancel" for pending (confirm dialog), empty state with link to courses |
| `/payments` | Payment history | Order id, payment id, amount, status, date |
| `/admin/courses` | Course management | Table, create/edit (shared `CourseForm`), publish/unpublish toggle, delete with confirm and a 409 explanation |
| `/admin/courses/new`, `/admin/courses/:id/edit` | Course form | title, description, type, price (rupees in the UI, sent as paise), start date/time, end date (optional), capacity, location/mode, instructor, thumbnail URL (optional) |
| `/admin/bookings` | Bookings overview | Filters, status badges, user, course, amount, timestamps, status history in a drawer |
| `/admin/payments` | Payments overview | Filters, statuses, Razorpay ids, a **Run reconciliation** button with a result summary |
| `*` | 404 | |

Every data view handles **loading** (skeletons), **empty**, **error** (message plus retry), **validation** and **success** (toast) states through the shared `feedback/` components; no ad-hoc spinners.

### 4.4 Checkout flow (most important UI)

Hide Razorpay behind an interface so the page does not depend on the provider:

```ts
interface CheckoutGateway {
  open(params: { orderId: string; amount: number; currency: string; keyId: string;
                 prefill: { name: string; email: string }; description: string }): Promise<CheckoutResult>;
}
type CheckoutResult =
  | { kind: 'success'; razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
  | { kind: 'failed'; code?: string; description?: string; razorpay_payment_id?: string }
  | { kind: 'dismissed' };
```

- `razorpayCheckout.ts` is the real implementation: load `https://checkout.razorpay.com/v1/checkout.js` with `loadScript`, open `new window.Razorpay({...})`, and resolve from `handler`, `modal.ondismiss` and `rzp.on('payment.failed')`. The **key id comes from the server's order response**; the client has no Razorpay env var and never sees the secret.
- `mockCheckout.tsx` is used when `VITE_USE_MOCKS=true`: a modal with "Simulate success / failure / close" buttons.
- Model the page as a small state machine (a `useCheckout` hook with a reducer): `idle → creating_order → awaiting_payment → verifying → confirmed` with branches `failed (retry)`, `dismissed (retry)`, `expired`, `error`.
- On `success`, call `/payments/verify`. **The UI shows "Confirmed" only when the server says the booking is `confirmed`**, never on the Checkout callback alone. If verification is inconclusive or the network drops, show "Confirming your payment…" and poll `GET /bookings/:id` (for example every 2s for up to 60s); the webhook or reconciliation will confirm it. Then show a friendly "still processing, check My Bookings" message.
- On `failed` or `dismissed`, post `/payments/failure` (only for `failed`) and let the user retry while the hold is active.
- When the countdown reaches zero, disable Pay, refetch the booking and show the expired state with "Book again".
- Double-click safe: disable buttons while mutations are in flight.

### 4.5 Mock layer (MSW)

- `mocks/db.ts` holds in-memory fixtures that mirror the seed data (section 10).
- Handlers implement the **same contract, envelope and error codes** as the real API, including: seat decrement, sold-out and duplicate-booking errors, the pending hold with `expiresAt`, verify → confirmed, role checks (403/404), and simulated latency (300–800 ms) so loading states are visible.
- Started in `main.tsx` only when `import.meta.env.VITE_USE_MOCKS === 'true'`. Turning the flag off must need **zero** other code changes.

### 4.6 Styling (Tailwind v4)

- Tokens in `index.css` under `@theme`: brand colour scale, semantic colours (success, warning, danger, info), radius, font. Use the tokens, never arbitrary hex values in components.
- Component variants through `cva` (`Button`: `primary | secondary | ghost | danger`, sizes `sm | md | lg`, `isLoading` prop).
- Clean, neutral, professional look. Polish comes after correctness.

---

## 5. Phase 2: Backend (`apps/server`)

### 5.1 Structure (modular, layered)

```
src/
├─ config/
│  ├─ env.ts            # Zod-parsed process.env; the app refuses to start on invalid config
│  ├─ db.ts             # connect + verify replica set (transactions available)
│  └─ logger.ts
├─ modules/
│  ├─ auth/       auth.routes.ts auth.controller.ts auth.service.ts session.model.ts token.service.ts
│  ├─ users/      user.model.ts user.service.ts
│  ├─ courses/    course.model.ts course.service.ts course.controller.ts course.routes.ts admin-course.routes.ts
│  ├─ bookings/   booking.model.ts booking.service.ts booking.stateMachine.ts booking.controller.ts booking.routes.ts
│  ├─ payments/   payment.model.ts payment.service.ts payment.controller.ts payment.routes.ts
│  │              gateway/ (PaymentGateway.ts interface, razorpay.gateway.ts, fake.gateway.ts)
│  ├─ webhooks/   webhookEvent.model.ts webhook.controller.ts webhook.service.ts webhook.routes.ts
│  └─ reconciliation/ reconciliation.service.ts reconciliation.job.ts
├─ middleware/   authenticate.ts authorize.ts validate.ts errorHandler.ts notFound.ts rateLimiters.ts requestId.ts
├─ utils/        AppError.ts withTransaction.ts crypto.ts (hmac + timingSafeEqual) pagination.ts
├─ app.ts        # createApp(deps): builds the Express app without listening (used by tests)
└─ server.ts     # connects DB, starts app and background jobs, graceful shutdown
scripts/
├─ seed.ts
└─ simulate-webhook.ts   # sends a correctly signed test webhook to localhost
tests/
```

Layering rules:
- **routes** wire middleware → **controllers** (HTTP only: read the validated input, call a service, send the envelope) → **services** (all business rules and transactions) → **models**.
- Services never touch `req`/`res`. Controllers hold no business logic.
- Dependencies (the payment gateway, clock, config) are injected through `createApp(deps)` so tests can swap in `FakeGateway` and a fixed clock.
- One `validate({ body, query, params })` middleware using the shared Zod schemas.
- One `errorHandler`: `AppError` → its code and status; Zod → `VALIDATION_ERROR` with field details; Mongo `E11000` → `CONFLICT` (or a domain code); anything else → `INTERNAL_ERROR` with no stack trace in production. Log with the request id.
- Security: `helmet`, CORS restricted to `CLIENT_ORIGIN` with credentials, JSON body limit (`100kb`), rate limits on `/auth/login` and `/auth/register`, Mongoose `strictQuery`, and only validated fields passed to queries (no raw `req.body` spread into updates).

### 5.2 Auth and sessions

- `bcrypt` with 12 rounds. `passwordHash` is `select: false` and never serialised.
- **Access token**: JWT, 15 min, payload `{ sub, role }`, sent as `Authorization: Bearer`.
- **Refresh token**: a random 256-bit value in an httpOnly cookie (`SameSite=Strict`, `Secure` in production, `path=/api/auth`, 7 days). Store only its **SHA-256 hash** in a `Session` collection `{ user, tokenHash, expiresAt, revokedAt, replacedBy, userAgent, ip }` with a TTL index on `expiresAt`.
- **Rotation**: every refresh issues a new token and revokes the old one. Reuse of a revoked token revokes all of that user's sessions (theft detection).
- Logout revokes the current session and clears the cookie.
- `authenticate` checks the JWT and loads the user. `authorize('admin')` checks the role. Ownership is checked **in services** (queries are scoped by `user: currentUser.id` unless the caller is admin).
- Admin accounts are created only by the seed script. Registration always creates `user`.

---

## 6. Data model, booking states and concurrency

### 6.1 Collections and indexes

**User**: `name, email (unique, lowercase), passwordHash, role, timestamps`.

**Course**: `title, slug (unique), description, type, price (int paise, min 0), currency ('INR'), startDate, endDate?, location, instructor, thumbnailUrl?, capacity (int ≥ 1), seatsAvailable (int ≥ 0), status, createdBy, timestamps`.
Indexes: `{ slug: 1 }` unique, `{ status: 1, startDate: 1 }`, text index on `title, description`.
Invariant: `0 ≤ seatsAvailable ≤ capacity` and `seatsAvailable = capacity − count(bookings with status pending|confirmed)`.

**Booking**: `user, course, status, amount, currency (snapshot taken at booking time), isActive (bool), expiresAt, razorpayOrderId?, paymentAttempts (int), confirmedAt?, cancelledAt?, statusHistory: [{ from, to, at, reason, source }], timestamps`.
- `isActive` is `true` exactly when status is `pending` or `confirmed`, and is set in the same update as the status.
- Indexes:
  - `{ user: 1, course: 1 }` **unique, partial `{ isActive: true }`**: at most one active booking per user per course, enforced by the database even under races.
  - `{ status: 1, expiresAt: 1 }` for the expiry and reconciliation jobs.
  - `{ user: 1, createdAt: -1 }` for My Bookings.
  - `{ razorpayOrderId: 1 }` unique, partial (exists).

**Payment** (one per Razorpay payment attempt): `booking, user, razorpayOrderId, razorpayPaymentId? (unique, partial), amount, currency, status, method?, errorCode?, errorDescription?, verifiedVia ('checkout' | 'webhook' | 'reconciliation'), refundId?, timestamps`.
**Never store card numbers, CVV, expiry, VPA or the raw Razorpay payload.** Copy only whitelisted fields from gateway responses.

**WebhookEvent**: `eventId (unique), event, razorpayOrderId?, razorpayPaymentId?, status ('processing' | 'processed' | 'failed'), attempts, error?, receivedAt, processedAt?`. No raw payload. TTL index (for example 30 days) is *optional*.

**Session**: see section 5.2.

### 6.2 Booking state machine

`booking.stateMachine.ts` holds the only allowed transitions. Every status change goes through one helper that performs a **conditional update** (`updateOne({ _id, status: { $in: allowedFrom } }, …)`), checks `modifiedCount`, sets `isActive` and appends to `statusHistory`. A transition that does not apply (already done by another process) is a no-op, not an error. That is what makes retries, duplicate webhooks and the jobs safe.

| From → To | Trigger | Seat effect |
|---|---|---|
| (new) → `pending` | `POST /bookings` | **take 1 seat** (held until `expiresAt`) |
| `pending` → `confirmed` | verified captured payment (verify, webhook or reconciliation) | keep |
| `pending` → `cancelled` | user cancels | **release 1** |
| `pending` → `expired` | hold time passed with no captured payment (job) | **release 1** |
| `pending` → `failed` | `MAX_PAYMENT_ATTEMPTS` failed attempts, or amount/currency mismatch | **release 1** |
| `expired`/`cancelled`/`failed` → `confirmed` | **late capture** and a seat can be re-taken atomically | **take 1** |
| `confirmed` → `cancelled` | *optional*: admin cancel with refund | **release 1** |

Seat-holding statuses: `pending`, `confirmed`. Releasing statuses: `cancelled`, `failed`, `expired`. A failed payment attempt does **not** fail the booking by itself: the user can retry within the hold until attempts run out.

### 6.3 Seat reservation: atomic plus transactional

`createBooking(userId, courseId)` runs in `session.withTransaction()` (which retries `TransientTransactionError` and `UnknownTransactionCommitResult` automatically):

1. Atomically take a seat with a guarded decrement:
   ```ts
   Course.findOneAndUpdate(
     { _id: courseId, status: 'published', startDate: { $gt: now }, seatsAvailable: { $gt: 0 } },
     { $inc: { seatsAvailable: -1 } },
     { new: true, session },
   );
   ```
   `null` → work out why (not found, not bookable or sold out) and throw `SEATS_UNAVAILABLE` / `COURSE_NOT_BOOKABLE`.
2. Insert the `pending` booking (amount snapshot, `expiresAt = now + BOOKING_HOLD_MINUTES`, `isActive: true`) in the same session.
3. Commit. If any step throws, the whole transaction aborts, so a seat is never lost without a booking or the reverse.

**Why this is race-safe:** MongoDB applies single-document updates atomically, so the `seatsAvailable > 0` filter and the `$inc` cannot interleave. When two users race for the last seat, exactly one update matches and the other gets `null`. The partial unique index rejects a second active booking from the same user even when two requests arrive at the same moment. The transaction ties the seat counter and the booking together. Every release (`$inc: +1`) happens in the same transaction as its conditional status change, so a seat is released only once.

### 6.4 Duplicates and retries in booking

- Before the transaction, look for an active booking for (user, course). If it is `pending`, return it with **200** (the client resumes payment). If it is `confirmed`, return `ALREADY_BOOKED` (409) with the `bookingId`.
- If two parallel requests from the same user both pass that check, the second insert hits `E11000` on the partial index. Catch it: the transaction aborts (its seat decrement rolls back) and the existing pending booking is returned. Result: **one booking, one seat**, whatever the number of retries.

### 6.5 Cancel and expiry

- Cancel (owner, `pending` only): in one transaction, conditionally move `pending → cancelled` and, **only if it changed**, `$inc seatsAvailable +1`.
- Expiry job (`setInterval`, every `EXPIRY_SWEEP_INTERVAL_MS`, batched): for each `pending` booking past `expiresAt + grace`, **first ask the gateway whether its order has a captured payment** (if so, confirm instead); otherwise expire it and release the seat as above.
- Use a job lock (a `JobLock` document with a lease) or design the job so concurrent runs are harmless. Conditional transitions already make it harmless; state this in the README.

### 6.6 Admin capacity edits

Changing capacity must keep the invariant without a race. Use one pipeline update guarded by `$expr`:

```ts
Course.findOneAndUpdate(
  { _id, $expr: { $gte: [newCapacity, { $subtract: ['$capacity', '$seatsAvailable'] }] } },
  [{ $set: {
      seatsAvailable: { $add: ['$seatsAvailable', { $subtract: [newCapacity, '$capacity'] }] },
      capacity: newCapacity,
  } }],
  { new: true },
);
```

`null` → 409 "capacity cannot be lower than the seats already booked (N)". Price changes do not affect existing bookings (amount snapshot).

---

## 7. Phase 3: Razorpay integration (test mode only)

### 7.1 Gateway abstraction

```ts
interface PaymentGateway {
  createOrder(input: { amount: number; currency: string; receipt: string; notes: Record<string, string> }): Promise<GatewayOrder>;
  fetchPayment(paymentId: string): Promise<GatewayPayment>;
  fetchOrderPayments(orderId: string): Promise<GatewayPayment[]>;
  capturePayment(paymentId: string, amount: number, currency: string): Promise<GatewayPayment>;
  refundPayment(paymentId: string, amount?: number): Promise<GatewayRefund>;
}
```

`razorpay.gateway.ts` wraps the official SDK and maps responses to these small whitelisted types. `fake.gateway.ts` is in-memory and used by tests (and the simulate script). Secrets come only from `env.ts`.

### 7.2 Create order: `POST /payments/orders`

1. Load the booking scoped to the current user. It must be `pending` and not expired, otherwise `BOOKING_NOT_PAYABLE` / `BOOKING_EXPIRED`.
2. **Idempotent:** if `booking.razorpayOrderId` exists, return that order (a Razorpay order allows several payment attempts).
3. Otherwise create the order with `amount = booking.amount` (the server price snapshot, **never** an amount from the client), `receipt = booking.id`, `notes = { bookingId, userId }`. Save it with a guarded update `{ _id, razorpayOrderId: { $exists: false } }`. If another request won the race, return the winner's order id.
4. Respond with `{ orderId, amount, currency, keyId: env.RAZORPAY_KEY_ID, booking, prefill }`.

### 7.3 Verify: `POST /payments/verify`

1. Signature: `expected = HMAC_SHA256(order_id + "|" + payment_id, RAZORPAY_KEY_SECRET)` (hex). Compare with `crypto.timingSafeEqual` (equal-length buffers; a different length means invalid). Invalid → `PAYMENT_VERIFICATION_FAILED`, recorded and logged.
2. The order id must belong to a booking owned by the caller.
3. **Do not trust the callback alone:** `gateway.fetchPayment(payment_id)` and check `order_id`, `amount === booking.amount`, `currency` and `status`. If `authorized`, capture it. Only `captured` confirms the booking.
4. Call the shared, idempotent **`confirmPayment({ orderId, paymentId, source })`**, which the webhook and reconciliation also use:
   - Upsert the `Payment` by `razorpayPaymentId` (unique, so duplicates collapse) with status `captured`.
   - `pending → confirmed` through the state machine (no-op if already confirmed).
   - If the booking is `expired`/`cancelled`/`failed` (late payment), try to **re-take a seat** (guarded `$inc -1`) and confirm in one transaction. If no seat is free, mark the booking `failed`, set the payment to `refund_pending`, call `gateway.refundPayment` and set `refunded` once Razorpay confirms (API response or `refund.processed` webhook). Record the reason in `statusHistory`.
   - Amount or currency mismatch → do not confirm. Flag the payment, move the booking to `failed` and log at error level.
5. Return the booking. The client shows success only if `status === 'confirmed'`.

### 7.4 Webhook: `POST /webhooks/razorpay`

- Mount with `express.raw({ type: 'application/json' })` **before** the global `express.json()`. The signature is computed over the exact raw bytes.
- Verify `X-Razorpay-Signature = HMAC_SHA256(rawBody, RAZORPAY_WEBHOOK_SECRET)` with a timing-safe compare. Invalid → 400 `INVALID_WEBHOOK_SIGNATURE`, nothing processed.
- **Idempotency** by the `x-razorpay-event-id` header:
  1. `insertOne({ eventId, event, status: 'processing', … })`. On `E11000`, load the existing event: `processed` → **200 and skip**; `processing` (another worker has it) → 200 and skip; `failed` → move it `failed → processing` conditionally and reprocess.
  2. Process, then set `processed`. On error, set `failed`, store the error message and return **500 so Razorpay retries**.
- Handle these events (ignore and acknowledge any others):
  - `payment.captured` and `order.paid` → `confirmPayment(…, source: 'webhook')`
  - `payment.authorized` → capture (if auto-capture is off), then confirm
  - `payment.failed` → upsert a `failed` Payment, increment `paymentAttempts`, move the booking to `failed` (releasing the seat) once `MAX_PAYMENT_ATTEMPTS` is reached
  - `refund.processed` / `refund.failed` → update the payment refund status
- Business-level idempotency (conditional transitions, unique payment id) means even a duplicate that gets past the event table does no harm. Two layers, explained in the README.
- Respond fast. The work is small enough to run inline, so no queue is needed. Mention a queue as a scale-up option in the README.

### 7.5 Reconciliation (payment succeeded but the app failed before updating the DB)

`reconciliation.service.ts`, run by a job every `RECONCILE_INTERVAL_MS` and on demand from `POST /admin/reconcile`:

1. Find bookings that are `pending` with a `razorpayOrderId`, plus recently `expired` ones with an order (lookback window).
2. For each, `gateway.fetchOrderPayments(orderId)`. Any `captured` payment → `confirmPayment(…, source: 'reconciliation')` (this also covers the late-payment refund path). Only `failed` payments → record them.
3. Return and log a summary `{ checked, confirmed, refunded, failed, errors }`. The admin page shows it.

Recovery has three layers: **verify** (synchronous) → **webhook** (asynchronous, retried by Razorpay for about 24h) → **reconciliation** (scheduled pull from Razorpay). The expiry job checks the gateway before releasing a seat, so a paid booking is never expired because its webhook was late.

### 7.6 Local webhook testing

- Document both: (a) a tunnel (`cloudflared` or `ngrok`) plus a webhook configured in the Razorpay test dashboard for `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`; and (b) `npm run webhook:simulate -- --event payment.captured --order <id> --payment <id>` signs a payload with the local secret and posts it, and can send the **same event id twice** to demo idempotency.

---

## 8. Phase 4: Automated tests

Server (Vitest + Supertest + `MongoMemoryReplSet`, `FakeGateway`, fixed clock). Each test file gets a fresh database. Required tests:

**Auth and authorization**
- register/login success; duplicate email 409; wrong password 401; the password hash never appears in any response
- protected route without a token 401, with an expired token `TOKEN_EXPIRED`
- a user calling an admin route 403
- user A cannot read, cancel or pay user B's booking (404)
- refresh rotation works; reusing an old refresh token revokes the sessions; logout invalidates the refresh token

**Booking and concurrency**
- booking decrements seats; sold-out course → `SEATS_UNAVAILABLE`; unpublished or past course → `COURSE_NOT_BOOKABLE`
- **last seat race:** capacity 1, 20 different users book in parallel (`Promise.all`) → exactly 1 `201`, 19 `409`, `seatsAvailable === 0`, exactly 1 active booking
- **same-user race:** one user sends 10 parallel booking requests → exactly 1 booking, seats decremented once
- pending → existing booking returned; confirmed → `ALREADY_BOOKED`
- cancel releases the seat once (cancelling twice does not double-release)
- the expiry job expires and releases; it confirms instead when the gateway reports a captured payment
- capacity cannot be reduced below booked seats

**Payments**
- create order is idempotent per booking (same order id twice); the amount comes from the booking
- verify with a valid signature + captured payment → `confirmed`; invalid signature → 400 and the booking stays `pending`
- amount mismatch → not confirmed
- **verify twice / verify + webhook** → one Payment, one confirmation
- webhook with a bad signature → 400; valid → confirms
- **duplicate webhook delivery** (same event id, 2–3 times, including in parallel) → processed once
- webhook processing error → 500, then a redelivery succeeds
- late capture after expiry with a free seat → confirmed; with no seat → `failed` + refund called
- reconciliation confirms a booking whose verify and webhook never arrived

Client (Vitest + RTL, smaller set): `useCheckout` reducer transitions; the checkout page shows "Confirmed" only after the server confirms; `ProtectedRoute`/`AdminRoute` redirects; `CourseForm` validation messages.

Root scripts: `npm test`, `npm run test:server`, `npm run test:client`, `npm run test:coverage`.

---

## 9. Environment variables

`apps/server/.env.example`
```
NODE_ENV=development
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/flumex?retryWrites=true&w=majority
JWT_ACCESS_SECRET=change-me-min-32-chars
JWT_ACCESS_TTL=15m
REFRESH_TOKEN_TTL_DAYS=7
COOKIE_SECURE=false
BCRYPT_ROUNDS=12
RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxx
RAZORPAY_WEBHOOK_SECRET=xxxxxxxx
BOOKING_HOLD_MINUTES=15
BOOKING_EXPIRY_GRACE_SECONDS=60
MAX_PAYMENT_ATTEMPTS=3
EXPIRY_SWEEP_INTERVAL_MS=60000
RECONCILE_INTERVAL_MS=300000
```

`apps/client/.env.example`
```
VITE_API_URL=/api
VITE_USE_MOCKS=true
```

`env.ts` validates all of these with Zod. In production, refuse to start if `RAZORPAY_KEY_ID` does not begin with `rzp_test_` (this project is test mode only) or if secrets are missing or too short.

---

## 10. Seed data (`npm run seed`)

Idempotent (safe to run twice). It creates:
- Admin: `admin@example.com` / `Admin@123`; users: `alice@example.com`, `bob@example.com` / `User@123`
- About 8 courses/workshops covering every case: several normal published ones (different prices and dates), **one with capacity 1** (for the race demo), one **sold out**, one **draft**, one **unpublished**, one **in the past** (not bookable)
- Sample bookings: Alice confirmed (with a captured Payment record), Bob pending, one expired, one cancelled, with consistent `seatsAvailable`

The MSW fixtures (section 4.5) mirror this data.

---

## 11. README (submission)

Sections:
1. Overview and feature checklist mapped to the assignment sections (✅ / ⚠️ partial / ❌ with a reason)
2. Tech stack and repository structure
3. Setup: prerequisites (Node LTS, a MongoDB Atlas free cluster), install, env files, seed, run dev (mock mode and full mode). Note that tests need no database setup: they start an in-memory replica set
4. Razorpay test setup: keys, webhook (tunnel), test cards/UPI from Razorpay's docs, the simulate script
5. Environment variable reference (table)
6. API reference (short table, or link to section 3 copied into `docs/API.md`)
7. **Design notes** (short and precise):
   - Concurrency: guarded atomic `$inc`, partial unique index, transactions, why two users cannot both get the last seat
   - Booking states and the seat-effect table
   - Payment verification: signature + server-side fetch, the client callback is never trusted
   - Webhook idempotency: event-id table + conditional transitions
   - Reliability and reconciliation: verify → webhook → reconcile; late-payment refund; expiry checks the gateway first
   - Token strategy: in-memory access token + rotating httpOnly refresh cookie with reuse detection
8. Testing: how to run, what is covered
9. Screenshots (`docs/screenshots/`) and demo video link
10. Assumptions and known limitations (for example: single currency INR; one seat per booking; inline webhook processing; no email notifications; refund on admin cancel optional; times in UTC, shown in local time)

---

## 12. Phases and time box (2 days)

| Phase | Scope | Done when |
|---|---|---|
| **0. Foundation** (~1.5h) | `git init`, workspaces, TS/ESLint/Prettier configs, `packages/shared` (enums, schemas, DTOs, error codes, envelope), `.env.example` files | `npm run typecheck` and `npm run lint` pass at the root |
| **1. Frontend** (~5h) | Section 4 in full against MSW: UI kit, layouts, auth, listing, details, checkout with mock gateway, My Bookings, payment history, admin pages | Every page works end to end in mock mode with loading/empty/error/success states; build passes |
| **2. Backend core** (~4h) | Section 5 + section 6: config, DB, auth/sessions, courses, bookings with transactions, state machine, expiry job, admin endpoints, seed | Client runs with `VITE_USE_MOCKS=false` against the real API for everything except payment |
| **3. Payments** (~3h) | Section 7: gateway, orders, verify, `confirmPayment`, webhook + idempotency, reconciliation, simulate script; swap the client to `razorpayCheckout` | A real Razorpay test payment confirms a booking; a duplicate webhook is ignored; reconciliation fixes a missed confirmation |
| **4. Tests** (~3h) | Section 8 | `npm test` green, including the race tests |
| **5. Docs and submission** (~1.5h) | Section 11, screenshots, demo video script, final review against the assignment checklist | README complete; no secrets in git (`git log -p` checked) |

If time runs short, cut in this order: admin stats → client tests → admin cancel with refund → UI polish. **Never cut** seat atomicity, signature verification, webhook idempotency, reconciliation or the race tests.

---

## 13. Coding standards

- **Reusable:** shared enums, schemas and types live once in `@app/shared`; UI primitives in `components/ui`; one `DataTable`, one `CourseForm`, one `withTransaction` helper, one state-transition helper, one `confirmPayment` used by verify, webhook and reconciliation.
- **Readable:** descriptive names (`reserveSeat`, `releaseSeat`, `transitionBooking`), small functions with a single purpose, early returns, no magic numbers or strings (use constants and config), comments only where the *why* is not obvious (for example, why the webhook route uses a raw body).
- **Maintainable:** feature folders, strict layering, dependency injection for external services, typed everything end to end, consistent error handling, no dead code or commented-out blocks, no `console.log` (use the logger).
- **Secure:** secrets only in env, never logged; never return `passwordHash`; whitelist fields from Razorpay; validate all input on the server; scope every query by owner unless admin.
- Commit in small conventional commits per phase (`feat(bookings): atomic seat reservation`), never committing `.env`.
