# System Design — Ticket Booking Platform

## 1. Seat Hold & TTL Mechanism

Each show has a `show_seats` row per physical seat, decoupled from the venue's static layout so different events can carry independent state. A seat's lifecycle is `AVAILABLE → HELD → BOOKED`, with `HELD` always carrying `held_by` and `hold_expires_at`.

When a customer clicks a seat, the backend writes `hold_expires_at = now() + TTL` (default 10 minutes, configurable via `SEAT_HOLD_TTL_SECONDS`) directly on the Postgres row — this is the source of truth. A mirrored key `seathold:<showSeatId>` is set in Redis with the same TTL, purely as a fast eviction signal.

Release happens two ways, working together:

- **Fast path (Redis keyspace notifications):** Redis fires an `expired` pub/sub event the instant a `seathold:*` key's TTL lapses. A subscriber flips the seat back to `AVAILABLE` in a transaction and broadcasts the change over Socket.io — typically sub-second latency from expiry to UI update.
- **Fallback path (DB sweep):** A cron job runs every 30 seconds and independently scans `show_seats WHERE status = 'HELD' AND hold_expires_at < now()`. This guards against a dropped Redis notification, a Redis restart without persistence, or any other reason the fast path might miss an expiry — Postgres remains authoritative regardless of what Redis does.

Manual release (checkout abandoned via explicit navigation away, or seat deselected) calls the same release routine synchronously, so the seat map updates immediately rather than waiting for the TTL.

## 2. Concurrency Prevention

Two customers clicking the same seat at the same millisecond must never both succeed. Two layers enforce this:

**Layer 1 — Redlock (Redis distributed lock).** Before touching the database, the backend attempts to acquire `seatlock:<showSeatId>` via Redlock, with a short TTL (5s) bounding how long any single hold/release operation may run. If two requests race, only one acquires the lock; the other fails immediately with a 409, giving fast, clear feedback rather than making the user wait behind a database lock. Because Redlock coordinates through Redis rather than in-process memory, this holds even with multiple backend instances behind a load balancer.

**Layer 2 — `SELECT ... FOR UPDATE` (Postgres row lock).** Inside the lock, the actual state transition happens in a transaction: `SELECT id, status FROM show_seats WHERE id = $1 FOR UPDATE`, followed by an `UPDATE ... WHERE status = 'AVAILABLE'`. The `WHERE status = 'AVAILABLE'` guard means even if two writers somehow both reached this point, only the first `UPDATE` affects a row — the second sees zero rows updated and the code treats that as a conflict. This is the authoritative safety net: it holds even if Redlock were bypassed or unavailable, because the database enforces it structurally, not just procedurally.

The same two-layer approach guards seat release and the final booking confirmation, which re-validates `status = 'HELD' AND held_by = <this customer>` before marking `BOOKED` — closing the gap between "I held it" and "I paid for it."

## 3. Waitlist Auto-Assignment Flow

Waitlist entries are scoped per `(event, seat category)` and ordered strictly by `joined_at`, backed by a partial index on `WAITING` rows for O(log n) lookups even at scale.

When a booking is cancelled, `booking.service.cancelBooking` frees each seat in a transaction, then — for each freed seat — immediately calls `waitlistService.tryAssignNextInLine(eventId, categoryId, seatId)`. That function:

1. Selects the oldest `WAITING` entry for the category using `FOR UPDATE SKIP LOCKED`. This is deliberate: if two seats in the same category free up concurrently (two simultaneous cancellations), each transaction skips rows already locked by the other, so two different waitlisted customers each get a real seat instead of racing for the same one.
2. Re-verifies the seat is still `AVAILABLE` (a direct customer booking could theoretically have taken it first) — if not, the offer is silently abandoned and the seat stays with whoever booked it.
3. Marks the seat `HELD` under the waitlisted customer's ID with a fresh TTL (`WAITLIST_OFFER_TTL_SECONDS`), and the waitlist entry moves to `OFFERED` with a unique `offer_token` and `offer_expires_at`.
4. Sends an email containing a link `/waitlist/offer/:token`, which the frontend resolves to a claim page showing the offer and a "Claim This Seat" action that calls the same booking-confirmation endpoint used for direct bookings.

## 4. Time-Limited Offer Handling & Escalation

A `waitlistOfferExpiry` worker sweeps every 20 seconds for `OFFERED` entries whose `offer_expires_at` has passed. For each:

1. The entry is marked `EXPIRED` and the seat is atomically reverted to `AVAILABLE` (only if it's still held by that specific customer, to avoid clobbering a seat someone else already booked through a separate path).
2. The freed seat is broadcast to the seat map immediately.
3. `tryAssignNextInLine` is called again for the same seat — cascading the offer to whoever is now first in line. This repeats indefinitely (bounded by however many people remain in the queue) until either someone completes checkout in time or the queue empties and the seat simply stays `AVAILABLE`.

Because each cascade re-runs the same `SKIP LOCKED` selection and `AVAILABLE` re-check used in the original assignment, the escalation path shares its correctness guarantees with the primary flow rather than duplicating logic that could drift out of sync.

## Trade-offs & Honest Limitations

- Redlock's guarantees depend on Redis availability; this implementation uses a single Redis node rather than the multi-node quorum the algorithm was designed for. For production traffic at real scale, running Redis in a small cluster (or accepting Postgres advisory locks as the sole mechanism) would be the more defensible choice.
- The cron-based fallback sweep (30s / 20s intervals) means worst-case staleness is bounded but nonzero — acceptable for a ticketing UI, not for anything requiring hard real-time guarantees.
- No payment gateway integration is included; "confirm booking" assumes payment success is already established. Wiring in Stripe/Razorpay would sit between seat-hold confirmation and the `bookings` INSERT.
