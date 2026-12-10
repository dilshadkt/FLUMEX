# Demo video script (about 6 minutes)

Two parts: a quick tour in **mock mode** (no setup, safe to repeat), then the parts that only the **real backend** can show (race, real Razorpay, webhook idempotency, reconciliation). Record at 1440×900.

## Before recording

- Full mode: `apps/server/.env` (or `.env.local`) filled in, `apps/client/.env` with `VITE_USE_MOCKS=false`, then `npm run seed` and `npm run dev`.
- A tunnel and Razorpay test webhook configured (README section 4), or use `npm run webhook:simulate` and say so on camera.
- Two browser profiles (or a private window) so Alice and Bob can be signed in at once, plus one for the admin.
- A terminal with the API log visible next to the browser.

## 1. Introduction (20 s)

"Flumex sells recorded courses, watched on the site, and live workshops with limited seats. The hard parts are seat accounting and payments, so that is what I will show." Show the landing page and the course listing.

## 2. Browse and book (60 s)

1. Course listing: search, the type filter (recorded courses, live workshops), "upcoming" toggle. Point out the sold-out badge on a workshop and the learner count on a recorded course.
2. Open a course. Note how the button label depends on state (log in to book, sold out, already booked, resume payment).
3. Log in as `bob@example.com` / `User@123`. Open `Node.js API Security Workshop` and book a seat; land on checkout with the **hold countdown**.

## 3. Pay (90 s)

1. Press Pay. In full mode, complete a Razorpay test payment (README section 4); in mock mode, "Simulate success".
2. The page says "Confirming…" and shows **Confirmed** only once the server reports the booking as `confirmed`.
3. Profile → My courses and Payments now show the booking and the payment (order id, payment id, amount, status).
4. Show a failure: book another workshop, pay with a failing test card (or "Simulate failure"), then retry. Mention the attempt limit.

## 4. The last-seat race (60 s)

Full mode, `System Design Masterclass (1 seat)`.

1. Sign in as Alice in one window and Bob in another; open the course in both.
2. Click **Book seat** in both at the same moment. Exactly one gets a booking; the other sees "No seats left" (`SEATS_UNAVAILABLE`).
3. Explain in two sentences: the guarded atomic `$inc` with `seatsAvailable > 0` inside a transaction, so two users cannot both take the last seat.
4. Optional: click Book twice quickly as the same user. One booking, one seat taken (the partial unique index).
5. Cancel the pending booking and show the seat coming back once.
6. Recorded course: as Bob, buy `Data Visualization with D3`, pay, and press **Watch now**. Open `/learn/data-visualization-with-d3` as someone who has not bought it: "Buy this course to watch it". (Alice already owns `React 19 in Practice`.)

## 5. Webhook idempotency and recovery (90 s)

1. Make a real test payment, then in the terminal resend the same event twice:
   `npm run webhook:simulate -- --event payment.captured --order <orderId> --payment <paymentId> --twice`
   The first answer is `duplicate: false`, the second `duplicate: true`. One payment, one confirmation.
2. Show an unsigned request being rejected with `400 INVALID_WEBHOOK_SIGNATURE`:
   `curl -i -X POST http://localhost:4000/api/webhooks/razorpay -H "content-type: application/json" -d "{}"`
3. **Reconciliation:** make a payment but stop the API before the verify call returns (or close the tab right after paying) so neither verify nor webhook lands. Restart, sign in as admin, open **Admin → Payments**, press **Run reconciliation**. The summary shows 1 confirmed and the booking becomes `confirmed`.

## 6. Admin (60 s)

1. Admin login: `admin@example.com` / `Admin@123`.
2. Courses: create a recorded course (paste a video link, see the preview) and a live workshop (date, place, capacity) with the same form, publish one, edit its capacity, and try to lower the capacity below the seats already booked (blocked with an explanation).
3. Try to delete a course that has bookings: 409 with the advice to unpublish.
4. Bookings: filters and the status history drawer. Payments: filters and Razorpay ids.

## 7. Wrap-up (20 s)

State the design points: atomic seat reservation, server-side payment verification, idempotent webhooks, reconciliation, rotating refresh tokens with reuse detection. End by running `npm test` in the terminal and showing the 20-users-for-one-seat race passing.

## Checks to read out loud

- A user opening another user's booking id gets a 404.
- A normal user calling an admin route gets a 403.
- The client never sees the Razorpay secret; the key id arrives in the order response.
