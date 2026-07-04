import { redlock } from '../../config/redlock';
import { withTransaction } from '../../config/database';
import { ApiError } from '../../utils/apiError';
import { env } from '../../config/env';
import { getIO } from '../../config/socket';

/**
 * CONCURRENCY PROTECTION STRATEGY
 * ---------------------------------------------------------------
 * Two independent layers guard against double-booking:
 *
 * 1) Redis Redlock (distributed lock) — acquired per show_seat_id BEFORE
 *    touching the DB. This is what makes "two clicks at the exact same
 *    millisecond" fail gracefully for one of them: only one request can
 *    hold the lock `seatlock:<showSeatId>` at a time, across ALL backend
 *    instances (horizontal scaling safe). Lock auto-expires (TTL) so a
 *    crashed process can never permanently strand a seat.
 *
 * 2) Postgres `SELECT ... FOR UPDATE` inside a transaction — the actual
 *    state check-and-set. Even if the Redis lock were somehow bypassed
 *    (e.g. Redlock unavailable), this row-level lock plus a WHERE clause
 *    that re-validates status prevents a second writer from succeeding.
 *
 * Together: Redlock gives fast-fail UX (reject instantly instead of
 * queueing behind a DB lock), while SELECT FOR UPDATE is the authoritative
 * safety net enforced by the database itself.
 */

const LOCK_TTL_MS = 5000; // time to complete the hold transaction itself

export async function holdSeatWithLock(showSeatId: string, userId: string, eventId: string) {
  let lock;
  try {
    lock = await redlock.acquire([`seatlock:${showSeatId}`], LOCK_TTL_MS);
  } catch {
    // Someone else is mid-transaction on this exact seat right now.
    throw new ApiError(409, `Seat is currently being processed by another user, please try a different seat`);
  }

  try {
    const updatedSeat = await withTransaction(async (client) => {
      const seatRes = await client.query(
        `SELECT id, status FROM show_seats WHERE id = $1 AND event_id = $2 FOR UPDATE`,
        [showSeatId, eventId]
      );
      if (seatRes.rows.length === 0) throw new ApiError(404, 'Seat not found for this event');
      const seat = seatRes.rows[0];

      if (seat.status !== 'AVAILABLE') {
        throw new ApiError(409, `Seat is no longer available (current status: ${seat.status})`);
      }

      const expiresAt = new Date(Date.now() + env.SEAT_HOLD_TTL_SECONDS * 1000);
      const updateRes = await client.query(
        `UPDATE show_seats
         SET status = 'HELD', held_by = $1, hold_expires_at = $2, version = version + 1
         WHERE id = $3 AND status = 'AVAILABLE'
         RETURNING *`,
        [userId, expiresAt, showSeatId]
      );

      if (updateRes.rows.length === 0) {
        // Lost a race despite the lock (defensive — should not normally happen)
        throw new ApiError(409, 'Seat was just taken by another customer');
      }

      return updateRes.rows[0];
    });

    // Register the same TTL in Redis so the auto-release worker can react
    // to expiry independently of the DB scheduler sweep (belt-and-braces).
    const { redis } = await import('../../config/redis');
    await redis.set(`seathold:${showSeatId}`, userId, 'EX', env.SEAT_HOLD_TTL_SECONDS);

    getIO().to(`event:${eventId}`).emit('seat_status_changed', {
      showSeatId,
      status: 'HELD',
      holdExpiresAt: updatedSeat.hold_expires_at,
    });

    return updatedSeat;
  } finally {
    await lock.release().catch(() => void 0);
  }
}

export async function releaseSeatWithLock(showSeatId: string, eventId: string, expectedUserId?: string) {
  let lock;
  try {
    lock = await redlock.acquire([`seatlock:${showSeatId}`], LOCK_TTL_MS);
  } catch {
    throw new ApiError(409, 'Seat is currently being processed, please retry');
  }

  try {
    const released = await withTransaction(async (client) => {
      const seatRes = await client.query(`SELECT * FROM show_seats WHERE id = $1 AND event_id = $2 FOR UPDATE`, [
        showSeatId,
        eventId,
      ]);
      if (seatRes.rows.length === 0) throw new ApiError(404, 'Seat not found');
      const seat = seatRes.rows[0];

      if (seat.status !== 'HELD') return null; // already released/booked — no-op
      if (expectedUserId && seat.held_by !== expectedUserId) {
        throw new ApiError(403, 'This seat is held by a different user');
      }

      const updateRes = await client.query(
        `UPDATE show_seats SET status = 'AVAILABLE', held_by = NULL, hold_expires_at = NULL, version = version + 1
         WHERE id = $1 RETURNING *`,
        [showSeatId]
      );
      return updateRes.rows[0];
    });

    if (released) {
      const { redis } = await import('../../config/redis');
      await redis.del(`seathold:${showSeatId}`);
      getIO().to(`event:${eventId}`).emit('seat_status_changed', {
        showSeatId,
        status: 'AVAILABLE',
      });
    }
    return released;
  } finally {
    await lock.release().catch(() => void 0);
  }
}
