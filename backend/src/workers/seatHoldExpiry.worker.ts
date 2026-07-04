import { redisSubscriber, enableKeyspaceNotifications } from '../config/redis';
import { pool } from '../config/database';
import { getIO } from '../config/socket';
import { logger } from '../utils/logger';
import cron from 'node-cron';

/**
 * AUTO-RELEASE ENGINE
 * ---------------------------------------------------------------
 * Primary path: Redis keyspace notifications. Every seat hold sets a key
 * `seathold:<showSeatId>` with a TTL matching SEAT_HOLD_TTL_SECONDS. When
 * Redis expires that key, it fires a pub/sub event on channel
 * `__keyevent@0__:expired`, which we subscribe to below and react to
 * INSTANTLY (sub-second) by flipping the seat back to AVAILABLE and
 * broadcasting the update over Socket.io.
 *
 * Fallback path: a cron sweep every 30s scans show_seats directly for any
 * HELD row whose hold_expires_at has already passed. This protects against
 * the (rare) case where the Redis key was evicted, Redis restarted without
 * persistence, or a notification was dropped — the source of truth is
 * always the Postgres hold_expires_at column, Redis is just the fast path.
 */

export async function startSeatHoldExpiryWorker() {
  await enableKeyspaceNotifications();
  const db = 0;
  await redisSubscriber.psubscribe(`__keyevent@${db}__:expired`);

  redisSubscriber.on('pmessage', async (_pattern, _channel, message) => {
    if (!message.startsWith('seathold:')) return;
    const showSeatId = message.replace('seathold:', '');
    await releaseIfStillHeld(showSeatId);
  });

  // DB-level fallback sweep
  cron.schedule('*/30 * * * * *', async () => {
    try {
      const res = await pool.query(
        `SELECT id, event_id FROM show_seats WHERE status = 'HELD' AND hold_expires_at < now()`
      );
      for (const row of res.rows) {
        await releaseIfStillHeld(row.id);
      }
    } catch (err) {
      logger.error('Seat hold sweep failed', err);
    }
  });

  logger.info('Seat hold auto-release worker started');
}

async function releaseIfStillHeld(showSeatId: string) {
  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const seatRes = await client.query(`SELECT * FROM show_seats WHERE id = $1 FOR UPDATE`, [showSeatId]);
      if (seatRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return;
      }
      const seat = seatRes.rows[0];
      if (seat.status !== 'HELD') {
        await client.query('ROLLBACK'); // already booked or released — no-op
        return;
      }
      await client.query(
        `UPDATE show_seats SET status = 'AVAILABLE', held_by = NULL, hold_expires_at = NULL, version = version + 1 WHERE id = $1`,
        [showSeatId]
      );
      await client.query('COMMIT');

      getIO().to(`event:${seat.event_id}`).emit('seat_status_changed', {
        showSeatId,
        status: 'AVAILABLE',
      });
      logger.info(`Auto-released expired hold for seat ${showSeatId}`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    logger.error('Failed to auto-release seat', err);
  }
}
