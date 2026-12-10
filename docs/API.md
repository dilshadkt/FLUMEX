# API reference

Base path `/api`. JSON only. Types and Zod schemas for every request and response live in `packages/shared` (`@app/shared`).

## Envelope

```jsonc
// success
{ "success": true, "data": {} }
// paginated success
{ "success": true, "data": { "items": [], "page": 1, "limit": 20, "total": 57 } }
// error
{ "success": false, "error": { "code": "SEATS_UNAVAILABLE", "message": "No seats left", "details": [] } }
```

Money is an integer in the smallest unit (paise) with `currency: "INR"`.

Authenticated routes take `Authorization: Bearer <accessToken>`. The refresh token is an httpOnly cookie scoped to `/api/auth`.

## Course types

| Type       | What it is                                    | Needs                                                   | Seats                                                                     |
| ---------- | --------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------- |
| `course`   | A recorded video, watched on Flumex once paid | `videoUrl` (YouTube, Vimeo or a direct .mp4/.webm file) | None: `startDate`, `location`, `capacity` and `seatsAvailable` are `null` |
| `workshop` | A live session                                | `startDate`, `location`, `capacity`                     | `seatsAvailable = capacity − bookings holding a seat`                     |

Every course also has `enrolledCount` (bookings that hold a place: pending or confirmed). The public course shape never includes `videoUrl`; admin responses do. `upcoming=true` keeps every recorded course and drops workshops that have started. `sort=popular` ranks by bookings made in the last 30 days, `sort=enrolled` by `enrolledCount`.

## Endpoints

| Method | Path                        | Access               | Notes                                                                                                                                                                                                                        |
| ------ | --------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/health`                   | public               | Liveness check                                                                                                                                                                                                               |
| POST   | `/auth/register`            | public               | `{ name, email, password }` → `{ user, accessToken }`, sets the refresh cookie. Role is always `user`. Rate limited                                                                                                          |
| POST   | `/auth/login`               | public               | `{ email, password }` → `{ user, accessToken }`, sets the refresh cookie. Rate limited                                                                                                                                       |
| POST   | `/auth/refresh`             | refresh cookie       | Rotates the refresh token → `{ user, accessToken }`. Reusing a revoked token revokes all sessions                                                                                                                            |
| POST   | `/auth/logout`              | refresh cookie       | Revokes the session and clears the cookie                                                                                                                                                                                    |
| GET    | `/auth/me`                  | user                 | Current user                                                                                                                                                                                                                 |
| GET    | `/courses`                  | public               | Published only. Query: `search`, `type`, `upcoming=true`, `sort=soonest\|popular\|enrolled`, `page`, `limit` (max 50)                                                                                                        |
| GET    | `/courses/:idOrSlug`        | public               | Published only (404 otherwise)                                                                                                                                                                                               |
| GET    | `/courses/:idOrSlug/video`  | buyer or admin       | A recorded course's `{ id, title, slug, description, instructor, thumbnailUrl, videoUrl }`. Needs a `confirmed` booking (kept if the course is unpublished later); otherwise `FORBIDDEN`. A workshop or hidden course is 404 |
| POST   | `/bookings`                 | user                 | `{ courseId }` → booking (`pending`, `expiresAt`). `201` when created; `200` with the existing booking when the user already has a pending one; `ALREADY_BOOKED` when confirmed                                              |
| GET    | `/bookings/me`              | user                 | Own bookings, paginated, newest first, optional `status` filter                                                                                                                                                              |
| GET    | `/bookings/:id`             | owner or admin       | Another user's booking returns **404**                                                                                                                                                                                       |
| POST   | `/bookings/:id/cancel`      | owner (pending only) | Releases the seat once                                                                                                                                                                                                       |
| POST   | `/payments/orders`          | owner                | `{ bookingId }` → `{ orderId, amount, currency, keyId, booking, prefill }`. Idempotent per booking; the amount is the booking's price snapshot                                                                               |
| POST   | `/payments/verify`          | owner                | `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }` → updated booking. Confirms only after checking the signature and fetching the payment from Razorpay                                                        |
| POST   | `/payments/failure`         | owner                | `{ razorpay_order_id, razorpay_payment_id?, code?, description? }`. Records the failed attempt only                                                                                                                          |
| GET    | `/payments/me`              | user                 | Own payment history                                                                                                                                                                                                          |
| POST   | `/webhooks/razorpay`        | Razorpay (signature) | Raw body, `X-Razorpay-Signature` and `x-razorpay-event-id` headers. Duplicates answer `200` with `{ received: true, duplicate: true }`                                                                                       |
| GET    | `/admin/courses`            | admin                | All statuses, filters and pagination                                                                                                                                                                                         |
| GET    | `/admin/courses/:id`        | admin                | One course, any status                                                                                                                                                                                                       |
| POST   | `/admin/courses`            | admin                | Create (status defaults to `draft`)                                                                                                                                                                                          |
| PATCH  | `/admin/courses/:id`        | admin                | Edit fields, including a workshop's capacity (cannot go below the seats already booked). The type cannot change once the course has bookings (409, path `type`)                                                              |
| PATCH  | `/admin/courses/:id/status` | admin                | `{ status: "published" \| "unpublished" }`                                                                                                                                                                                   |
| DELETE | `/admin/courses/:id`        | admin                | Only if the course never had a booking; otherwise 409                                                                                                                                                                        |
| GET    | `/admin/bookings`           | admin                | Filters: `status`, `courseId`, `email`, date range; user and course included                                                                                                                                                 |
| GET    | `/admin/payments`           | admin                | Filters: `status`, `bookingId`, `orderId`                                                                                                                                                                                    |
| POST   | `/admin/reconcile`          | admin                | Runs reconciliation now → `{ checked, confirmed, refunded, failed, errors }`                                                                                                                                                 |

Not implemented: `GET /admin/stats` (optional in the brief).

## Error codes

| Code                          | HTTP |
| ----------------------------- | ---- |
| `VALIDATION_ERROR`            | 400  |
| `PAYMENT_VERIFICATION_FAILED` | 400  |
| `INVALID_WEBHOOK_SIGNATURE`   | 400  |
| `UNAUTHORIZED`                | 401  |
| `TOKEN_EXPIRED`               | 401  |
| `FORBIDDEN`                   | 403  |
| `NOT_FOUND`                   | 404  |
| `CONFLICT`                    | 409  |
| `ALREADY_BOOKED`              | 409  |
| `SEATS_UNAVAILABLE`           | 409  |
| `COURSE_NOT_BOOKABLE`         | 409  |
| `BOOKING_NOT_PAYABLE`         | 409  |
| `BOOKING_EXPIRED`             | 409  |
| `RATE_LIMITED`                | 429  |
| `INTERNAL_ERROR`              | 500  |

The mapping to HTTP status lives in one place on the server.
